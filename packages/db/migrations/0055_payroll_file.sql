-- Q-09, PAY-01: until T&K names its payroll system, the file comes in two
-- layouts most systems import: every day (one row a person, day and pay code)
-- or totals by person (one row a person and earning code). Each person carries
-- the ID the payroll system knows them by. The agency names the earning codes
-- for mileage and expenses.
ALTER TABLE app.staff
  ADD COLUMN payroll_id text CHECK (payroll_id IS NULL OR length(payroll_id) BETWEEN 1 AND 40);
CREATE UNIQUE INDEX staff_payroll_id ON app.staff (tenant_id, payroll_id) WHERE payroll_id IS NOT NULL;

ALTER TABLE app.agency_settings
  ADD COLUMN payroll_layout text NOT NULL DEFAULT 'detail' CHECK (payroll_layout IN ('detail', 'earnings')),
  ADD COLUMN payroll_mileage_code text NOT NULL DEFAULT 'MILEAGE' CHECK (payroll_mileage_code ~ '^[A-Za-z0-9_-]{1,20}$'),
  ADD COLUMN payroll_expense_code text NOT NULL DEFAULT 'REIMB' CHECK (payroll_expense_code ~ '^[A-Za-z0-9_-]{1,20}$');
