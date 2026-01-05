-- 02_rls_toggle.sql
-- Toggle RLS ON/OFF for demo/testing

USE HealthCareDB;
GO
-- For demo (doctor/admin can see results easily):
ALTER SECURITY POLICY PrescriptionSecurityPolicy WITH (STATE = OFF);
GO

-- To enable back:
-- ALTER SECURITY POLICY PrescriptionSecurityPolicy WITH (STATE = ON);
