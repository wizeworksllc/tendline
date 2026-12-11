-- Q-14, CLIENT-06: how long a discharged client's records are kept, set by the
-- Owner. A record is kept the agency's years after discharge, and a minor's at
-- least until they reach the agency's age, whichever is later. A hold keeps a
-- record past that date (a lawsuit, an audit, a records request). The worker
-- tells the Owner when a record's date has passed; nothing is deleted on its own.
ALTER TABLE app.agency_settings
  ADD COLUMN retention_years integer NOT NULL DEFAULT 7 CHECK (retention_years BETWEEN 5 AND 30),
  ADD COLUMN retention_minor_age integer NOT NULL DEFAULT 19 CHECK (retention_minor_age BETWEEN 18 AND 28);

ALTER TABLE app.clients
  ADD COLUMN records_hold text CHECK (records_hold IS NULL OR length(records_hold) BETWEEN 1 AND 300);

ALTER TABLE app.notifications DROP CONSTRAINT notifications_kind_check;
ALTER TABLE app.notifications ADD CONSTRAINT notifications_kind_check CHECK (kind IN (
  'authorization_ending', 'authorization_units_low', 'credential_expiring',
  'referral_due_soon', 'referral_overdue', 'visit_sent_back', 'card_inactive_scan',
  'card_far_scans', 'records_due'));
