-- 0016 Agency profile (PLAT-07)
-- The details the agency keeps itself, on the settings General page. The name
-- people see, the crisis line, the time zone and the language stay in the
-- platform tables, set from tenants/ when Tendline sets the agency up.

ALTER TABLE app.agency_settings
  -- On invoices.
  ADD COLUMN legal_name     text CHECK (length(legal_name) <= 200),
  ADD COLUMN main_phone     text CHECK (length(main_phone) <= 40),
  -- REF-01: where notices of a new referral from the website go.
  ADD COLUMN referral_email text CHECK (length(referral_email) <= 200);
