-- 0053 Note deadline (DASH-03, D-39)
--
-- How many hours after check-out a visit's note counts as overdue. The Owner
-- and Operations set it with the other visit rules; 24 hours until they do.

ALTER TABLE app.agency_settings
  ADD COLUMN note_overdue_hours integer NOT NULL DEFAULT 24 CHECK (note_overdue_hours BETWEEN 4 AND 168);
