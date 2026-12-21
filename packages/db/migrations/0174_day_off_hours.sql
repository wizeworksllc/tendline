-- 0174 A day off pays the hours the person was scheduled for (PTO-05, D-112)
-- A whole day of paid time off pays the length of the person's weekly hours on
-- that weekday (SCHED-03). Stretches that overlap count once. A person with no
-- weekly hours on file is paid 8 hours, Monday to Friday, as D-83 paid everyone.

-- Seven numbers, Monday first (as isodow): the hours a day off pays on each weekday.
CREATE FUNCTION app.day_off_hours(sid uuid) RETURNS numeric[]
  LANGUAGE sql STABLE
  SET search_path = pg_catalog, app
  AS $$
    SELECT CASE
      WHEN NOT EXISTS (SELECT 1 FROM app.staff_availability WHERE staff_id = sid) THEN '{8,8,8,8,8,0,0}'::numeric[]
      ELSE (
        SELECT array_agg(coalesce((
          SELECT round(sum(extract(epoch FROM upper(r) - lower(r))) / 3600, 2)
            FROM (SELECT unnest(range_agg(tsrange(date '2000-01-01' + a.starts, date '2000-01-01' + a.ends))) AS r
                    FROM app.staff_availability a WHERE a.staff_id = sid AND a.weekday = d) one_day
        ), 0) ORDER BY d)
        FROM generate_series(1, 7) d)
    END
  $$;

-- Set when the time off is approved, so what the supervisor approved is what is
-- paid: a change to the person's weekly hours afterwards does not change it.
ALTER TABLE app.time_off
  ADD COLUMN day_hours numeric(5, 2)[] CHECK (cardinality(day_hours) = 7);
COMMENT ON COLUMN app.time_off.day_hours IS 'PTO-05: the hours a whole day off pays on each weekday, Monday first, as approved. Null until then, and on time off approved before 0174.';
