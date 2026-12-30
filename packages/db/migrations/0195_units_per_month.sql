-- 0195 Units on an authorization are for each month, or for all its dates (AUTH-01, AUTH-03, D-177)
-- Each Regional Center says how it writes them. California's centers write a
-- monthly maximum, so a month is the default. A month the authorization covers
-- only in part still gets all of its units.
ALTER TABLE app.regional_centers
  ADD COLUMN units_period text NOT NULL DEFAULT 'month' CHECK (units_period IN ('month', 'total'));

-- AUTH-03: the units an authorization has used in a month (YYYY-MM): approved,
-- billed and locked visits, over every version of it. For a center that writes
-- units for all the dates, the units used so far, whatever the month.
CREATE FUNCTION app.units_used(auth uuid, month text) RETURNS numeric
  LANGUAGE sql STABLE
  AS $$
  WITH RECURSIVE chain AS (
    SELECT a.id, a.supersedes_id FROM app.authorizations a WHERE a.id = auth
    UNION ALL
    SELECT p.id, p.supersedes_id FROM chain c JOIN app.authorizations p ON p.id = c.supersedes_id
  )
  SELECT CASE WHEN r.units_period = 'total' THEN a.units_used ELSE coalesce((
    SELECT sum(v.units) FROM app.visits v JOIN chain c ON c.id = v.authorization_id
    WHERE v.status IN ('approved', 'billed', 'locked') AND to_char(v.scheduled_start, 'YYYY-MM') = month), 0) END
  FROM app.authorizations a
    JOIN app.vendor_services s ON s.id = a.vendor_service_id
    JOIN app.regional_centers r ON r.id = s.regional_center_id
  WHERE a.id = auth
  $$;

-- AUTH-03: the units an authorization has for a month (YYYY-MM). By the month:
-- all of them in every month its dates touch, none outside. For all the dates:
-- all of them, whatever the month.
CREATE FUNCTION app.units_for_month(auth uuid, month text) RETURNS numeric
  LANGUAGE sql STABLE
  AS $$
  SELECT CASE WHEN r.units_period = 'total' OR month BETWEEN to_char(a.start_date, 'YYYY-MM') AND to_char(a.end_date, 'YYYY-MM')
    THEN a.units_authorized ELSE 0 END
  FROM app.authorizations a
    JOIN app.vendor_services s ON s.id = a.vendor_service_id
    JOIN app.regional_centers r ON r.id = s.regional_center_id
  WHERE a.id = auth
  $$;
GRANT EXECUTE ON FUNCTION app.units_used(uuid, text) TO tendline_rw;
GRANT EXECUTE ON FUNCTION app.units_for_month(uuid, text) TO tendline_rw;
