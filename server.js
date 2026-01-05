require("dotenv").config();
const express = require("express");
const session = require("express-session");
const sql = require("mssql");

const app = express();
app.set("view engine", "ejs");
app.use(express.urlencoded({ extended: true }));

app.use(
  session({
    secret: process.env.SESSION_SECRET || "devsecret",
    resave: false,
    saveUninitialized: false,
  })
);

const dbConfig = {
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  server: process.env.DB_SERVER || "localhost",
  database: process.env.DB_DATABASE || "HealthCareDB",
  options: {
    encrypt: false, // local SQL Server = keep false
    trustServerCertificate: true,
  },
};

// Optional: named instance (e.g. SQLEXPRESS)
if (process.env.DB_INSTANCE) {
  dbConfig.options.instanceName = process.env.DB_INSTANCE;
}

// Optional: explicit port (e.g. 1433)
if (process.env.DB_PORT) {
  dbConfig.port = Number(process.env.DB_PORT);
}

let pool;
async function getPool() {
  if (!pool) pool = await sql.connect(dbConfig);
  return pool;
}

function requireAuth(req, res, next) {
  if (!req.session.user) return res.redirect("/login");
  next();
}
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.session.user) return res.redirect("/login");
    if (!roles.includes(req.session.user.RoleName)) return res.status(403).send("Forbidden");
    next();
  };
}

// Home redirect by role
app.get("/", requireAuth, (req, res) => {
  const role = req.session.user.RoleName;
  if (role === "Admin") return res.redirect("/admin");
  if (role === "Doctor") return res.redirect("/doctor");
  if (role === "Patient") return res.redirect("/patient");
  return res.send("Unknown role: " + role);
});

// Login
app.get("/login", (req, res) => res.render("login", { error: null }));

app.post("/login", async (req, res) => {
  const { username, password } = req.body;

  try {
    const p = await getPool();
    const result = await p
      .request()
      .input("Username", sql.NVarChar(50), username)
      .input("Password", sql.NVarChar(200), password)
      .execute("dbo.usp_LoginAppUser");

    const user = result.recordset?.[0];
    if (!user) return res.render("login", { error: "Invalid username/password" });

    // keep full row (UserId, Username, Email, RoleName)
    req.session.user = user;
    res.redirect("/");
  } catch (e) {
    console.error(e);
    res.status(500).send("Login error: " + e.message);
  }
});

app.get("/logout", (req, res) => {
  req.session.destroy(() => res.redirect("/login"));
});

// ===== Admin: see all prescriptions =====
app.get("/admin", requireRole("Admin"), async (req, res) => {
  const p = await getPool();

  const q = `
    SELECT TOP 200
      pr.PrescriptionId,
      pr.PatientUserId,
      pat.Username AS PatientUsername,
      pr.DoctorUserId,
      doc.Username AS DoctorUsername,
      pr.Medication, pr.Dosage, pr.Instructions,
      pr.CreatedAt, pr.UpdatedAt
    FROM dbo.Prescription pr
    LEFT JOIN dbo.AppUser pat ON pat.UserId = pr.PatientUserId
    LEFT JOIN dbo.AppUser doc ON doc.UserId = pr.DoctorUserId
    ORDER BY pr.CreatedAt DESC;
  `;

  const prescriptions = await p.request().query(q);
  res.render("admin", { user: req.session.user, prescriptions: prescriptions.recordset });
});

// ===== Doctor: add prescription + view own added =====
app.get("/doctor", requireRole("Doctor"), async (req, res) => {
  const p = await getPool();

  const patients = await p.request().query(`
    SELECT UserId, Username, Email
    FROM dbo.AppUser
    WHERE RoleName = 'Patient' AND IsActive = 1
    ORDER BY UserId;
  `);

  const prescriptions = await p.request()
    .input("DoctorUserId", sql.Int, req.session.user.UserId)
    .query(`
      SELECT TOP 200
        pr.PrescriptionId,
        pr.PatientUserId,
        pat.Username AS PatientUsername,
        pr.Medication, pr.Dosage, pr.Instructions,
        pr.CreatedAt
      FROM dbo.Prescription pr
      LEFT JOIN dbo.AppUser pat ON pat.UserId = pr.PatientUserId
      WHERE pr.DoctorUserId = @DoctorUserId
      ORDER BY pr.CreatedAt DESC;
    `);

  res.render("doctor", {
    user: req.session.user,
    patients: patients.recordset,
    prescriptions: prescriptions.recordset,
    error: null
  });
});

app.post("/doctor/add-prescription", requireRole("Doctor"), async (req, res) => {
  const { patientUserId, medication, dosage, instructions } = req.body;

  console.log("ADD PRESCRIPTION BODY:", req.body); // <-- debug

  try {
    const p = await getPool();

    const result = await p.request()
      .input("PatientUserId", sql.Int, parseInt(patientUserId, 10))
      .input("DoctorUserId", sql.Int, req.session.user.UserId)
      .input("Medication", sql.NVarChar(300), medication)
      .input("Dosage", sql.NVarChar(200), dosage || null)
      .input("Instructions", sql.NVarChar(600), instructions || null)
      .execute("dbo.usp_DoctorAddPrescription");

    console.log("PROC RESULT:", result.recordset); // should show NewPrescriptionId
    res.redirect("/doctor");
  } catch (e) {
    console.error("ADD PRESCRIPTION ERROR:", e);
    res.status(500).send("Add prescription failed: " + e.message);
  }
});


// ===== Patient: see only own prescriptions =====
app.get("/patient", requireRole("Patient"), async (req, res) => {
  const p = await getPool();

  const prescriptions = await p.request()
    .input("PatientUserId", sql.Int, req.session.user.UserId)
    .query(`
      SELECT TOP 200
        pr.PrescriptionId,
        pr.Medication, pr.Dosage, pr.Instructions,
        pr.CreatedAt,
        doc.Username AS DoctorUsername
      FROM dbo.Prescription pr
      LEFT JOIN dbo.AppUser doc ON doc.UserId = pr.DoctorUserId
      WHERE pr.PatientUserId = @PatientUserId
      ORDER BY pr.CreatedAt DESC;
    `);

  res.render("patient", { user: req.session.user, prescriptions: prescriptions.recordset });
});

app.listen(3000, () => console.log("Web running: http://localhost:3000"));
