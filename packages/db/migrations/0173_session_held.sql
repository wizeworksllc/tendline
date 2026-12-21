-- 0173 A session the office says took place (VISIT-10, D-111)
-- A phone takes a check-in only on the day itself. A session nobody checked in
-- to, or never checked out of, is finished by the office afterwards: the times,
-- who said so and how they know.
ALTER TABLE app.facility_sessions
  ADD COLUMN held_note text CHECK (char_length(held_note) BETWEEN 1 AND 500),
  ADD COLUMN held_at   timestamptz,
  ADD COLUMN held_by   uuid,
  ADD CONSTRAINT facility_sessions_held_by_fk FOREIGN KEY (tenant_id, held_by) REFERENCES app.staff (tenant_id, id),
  ADD CONSTRAINT facility_sessions_held CHECK ((held_note IS NULL) = (held_at IS NULL) AND (held_note IS NULL OR status = 'done'));
COMMENT ON COLUMN app.facility_sessions.held_note IS 'How the office knows the session took place. Never a client''s name.';
