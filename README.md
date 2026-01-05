# HealthCare Web App (Node + Express + SQL Server)

## How to run
1) Restore HealthCareDB in SQL Server (provided by lecturer/group)
2) Run SQL scripts in folder `sql/` in this order:
   - `01_security_and_logins.sql`
   - `02_rls_toggle.sql` (optional: OFF for demo)

3) In project root, install deps:
```bash
npm install

Create .env file (copy from .env.example) and edit if needed.

Start the app:

npm run dev


Open: http://localhost:3000

Test users (AppUser table)

admin1 / Admin@123!

doc1 / Doc@123!

patient1 / Patient@123!

patient2 / Patient2@123!

Features

Login uses stored procedure: dbo.usp_LoginAppUser

Role-based pages:

Admin: view all prescriptions

Doctor: add prescriptions + view own

Patient: view own prescriptions

Database includes Row-Level Security policy on Prescription:

Demo submission disables RLS to show data clearly in web app

Can be re-enabled using 02_rls_toggle.sql


---

# Step 4 — Create `.gitignore` (still “complete” repo)
Create **.gitignore**:

```gitignore
node_modules/
.env
.vscode/
*.log
