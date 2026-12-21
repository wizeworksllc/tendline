-- LMS-06 (D-118): a video upload that stopped goes on from where it stopped. The
-- browser loses the file when the page goes (a sign-out, a closed tab), so the person
-- chooses it again; the fingerprint says it is the same file. What arrived is kept
-- 7 days from the last part, not 1 day from the start.
--   touched_at:  when the last part arrived (or the upload started).
--   fingerprint: SHA-256 of the video's first megabyte, in hex, as the browser said.
ALTER TABLE app.course_files
  ADD COLUMN touched_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN fingerprint text CHECK (fingerprint ~ '^[0-9a-f]{64}$');
ALTER TABLE platform.course_files
  ADD COLUMN touched_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN fingerprint text CHECK (fingerprint ~ '^[0-9a-f]{64}$');

-- An upload with no new part for 7 days has stopped.
CREATE OR REPLACE FUNCTION platform.stop_stale_course_uploads() RETURNS void
  LANGUAGE sql SECURITY DEFINER
  SET search_path = pg_catalog, platform
  AS $$ UPDATE platform.course_files SET state = 'failed', error = 'stopped' WHERE state = 'uploading' AND touched_at < now() - interval '7 days' $$;
