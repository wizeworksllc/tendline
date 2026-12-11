-- TEN-11: the console's Health box. The worker writes down when each pass ends;
-- operators log the quarterly backup restore test (Operations: "Restore test each
-- quarter, logged"). Neither holds agency data.

CREATE TABLE platform.job_runs (
  job         text PRIMARY KEY CHECK (job IN ('worker')),
  finished_at timestamptz NOT NULL
);

-- The worker has no operator: it records its pass through this, and nothing else.
CREATE FUNCTION platform.record_job_run(p_job text) RETURNS void
  LANGUAGE sql SECURITY DEFINER
  SET search_path = pg_catalog, platform
  AS $$
    INSERT INTO platform.job_runs (job, finished_at) VALUES (p_job, now())
    ON CONFLICT (job) DO UPDATE SET finished_at = excluded.finished_at
  $$;
REVOKE ALL ON FUNCTION platform.record_job_run(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION platform.record_job_run(text) TO tendline_rw;

CREATE TABLE platform.restore_tests (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tested_on   date NOT NULL,
  passed      boolean NOT NULL,
  -- What was restored, where, and what was checked. Infrastructure words only.
  note        text NOT NULL CHECK (length(trim(note)) BETWEEN 10 AND 1000),
  recorded_by uuid NOT NULL REFERENCES platform.operators (id),
  recorded_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX restore_tests_newest ON platform.restore_tests (tested_on DESC, recorded_at DESC);

GRANT SELECT ON platform.job_runs TO tendline_rw;
GRANT SELECT, INSERT ON platform.restore_tests TO tendline_rw;
ALTER TABLE platform.job_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform.restore_tests ENABLE ROW LEVEL SECURITY;
CREATE POLICY operator_read ON platform.job_runs FOR SELECT TO tendline_rw
  USING (platform.acting_operator() IS NOT NULL);
CREATE POLICY operator_read ON platform.restore_tests FOR SELECT TO tendline_rw
  USING (platform.acting_operator() IS NOT NULL);
-- A test is logged in the acting operator's name.
CREATE POLICY operator_log ON platform.restore_tests FOR INSERT TO tendline_rw
  WITH CHECK (recorded_by = platform.acting_operator());
