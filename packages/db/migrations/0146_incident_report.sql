-- 0146 The Incidents report can be emailed like the others (QA-04, DASH-05).
--
-- The report names allowed are read from the constraint as it stands and
-- 'incidents' is added, so a report another change adds is kept.
DO $$
DECLARE names text[];
BEGIN
  SELECT array_agg(DISTINCT m[1]) INTO names
    FROM pg_constraint c, regexp_matches(pg_get_constraintdef(c.oid), '''([a-z_]+)''', 'g') AS m
   WHERE c.conrelid = 'app.report_schedules'::regclass AND c.conname = 'report_schedules_report_check';
  names := names || ARRAY['incidents'];
  ALTER TABLE app.report_schedules DROP CONSTRAINT report_schedules_report_check;
  EXECUTE format('ALTER TABLE app.report_schedules ADD CONSTRAINT report_schedules_report_check CHECK (report IN (%s))',
    (SELECT string_agg(DISTINCT quote_literal(k), ', ') FROM unnest(names) k));
END $$;
