-- 0005 Each agency's day in its own time zone (TEN-01)
--
-- current_date, date casts and to_char follow the session TimeZone. The server
-- runs in UTC, so in California an evening discharge was dated tomorrow, and a
-- rate or authorization "in effect today" flipped hours early. withTenant now
-- sets TimeZone to the agency's zone for its transaction. The app role cannot
-- read platform.tenants, so it asks through this function, like
-- platform.resolve_tenant.

CREATE FUNCTION platform.tenant_time_zone(p_tenant uuid)
  RETURNS text
  LANGUAGE sql STABLE SECURITY DEFINER
  SET search_path = pg_catalog, platform
  AS $$ SELECT time_zone FROM platform.tenants WHERE id = p_tenant $$;
REVOKE ALL ON FUNCTION platform.tenant_time_zone(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION platform.tenant_time_zone(uuid) TO tendline_rw;
