-- 01_security_and_logins.sql
-- Run in SSMS

USE master;
GO
IF NOT EXISTS (SELECT 1 FROM sys.server_principals WHERE name = 'hc_web_login')
BEGIN
  CREATE LOGIN hc_web_login
  WITH PASSWORD = 'Web@123Strong!',
       CHECK_POLICY = ON,
       CHECK_EXPIRATION = OFF;
END
GO

USE HealthCareDB;
GO

IF NOT EXISTS (SELECT 1 FROM sys.database_principals WHERE name = 'hc_web_user')
BEGIN
  CREATE USER hc_web_user FOR LOGIN hc_web_login;
END
GO

IF NOT EXISTS (SELECT 1 FROM sys.database_principals WHERE name = 'role_Web')
BEGIN
  CREATE ROLE role_Web;
  ALTER ROLE role_Web ADD MEMBER hc_web_user;
END
GO

-- Allow stored procedures used by website
GRANT EXECUTE ON dbo.usp_LoginAppUser TO role_Web;
GRANT EXECUTE ON dbo.usp_DoctorAddPrescription TO role_Web;

-- Allow reads for pages
GRANT SELECT ON dbo.AppUser TO role_Web;
GRANT SELECT ON dbo.Prescription TO role_Web;
GO
