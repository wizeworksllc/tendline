-- 0181 The email after a release (REL-19, D-116)
--
-- The newest release each person was emailed about, so nobody gets one twice.
-- Null until the first one. Only the worker writes it, on production.
ALTER TABLE app.user_preferences
  ADD COLUMN emailed_release text CHECK (emailed_release ~ '^\d+\.\d+\.\d+$');
