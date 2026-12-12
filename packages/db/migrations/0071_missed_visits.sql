-- VISIT-01: a visit that did not happen and was not cancelled ahead is missed,
-- with the reason (D-55). Missed visits never bill or pay.
ALTER TABLE app.visits DROP CONSTRAINT visits_status_check;
ALTER TABLE app.visits ADD CONSTRAINT visits_status_check
  CHECK (status IN ('scheduled', 'in_progress', 'submitted', 'approved', 'sent_back', 'billed', 'locked', 'cancelled', 'missed'));
ALTER TABLE app.visits
  ADD COLUMN missed_reason text CHECK (missed_reason IN ('not_home', 'late_cancel', 'client_ill', 'staff_unable', 'other')),
  ADD COLUMN missed_note text CHECK (char_length(missed_note) <= 500),
  ADD CONSTRAINT visits_missed CHECK ((status = 'missed') = (missed_reason IS NOT NULL)),
  ADD CONSTRAINT visits_missed_note CHECK (missed_reason IS DISTINCT FROM 'other' OR char_length(missed_note) >= 1);
