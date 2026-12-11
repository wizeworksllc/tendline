-- 0047 Agency mailing address (PLAT-07, PLAT-10)
-- The office address the agency gives on its emails' footer, as one line
-- ("100 Example Way, Fresno, CA 93721"). The agency keeps it on Settings >
-- General. No client is ever at this address.

ALTER TABLE app.agency_settings
  ADD COLUMN mailing_address text CHECK (length(mailing_address) <= 200);
