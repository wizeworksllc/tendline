-- TEN-07: the moment an agency went live, for the console's "Live since".
-- Set when an operator takes it live from setting up, and by the tenant import
-- when it adds an agency as live. Resuming after a suspension keeps it. An
-- agency that went live through the console before this column gets the time
-- its "went_live" row in the operator audit log records (0066); any other keeps
-- null, because nothing recorded when it went live.
ALTER TABLE platform.tenants ADD COLUMN went_live_at timestamptz;

UPDATE platform.tenants t
   SET went_live_at = e.at
  FROM (SELECT tenant_id, min(at) AS at FROM platform.operator_events WHERE action = 'went_live' GROUP BY tenant_id) e
 WHERE e.tenant_id = t.id;

-- TEN-08, PORTAL-01: an agency's switches, for the API to read before it lets
-- someone in (the facility portal). The app role cannot read platform.tenants,
-- so it asks through this function, like platform.tenant_time_zone. Switches
-- only: no names, addresses or people.
CREATE FUNCTION platform.tenant_feature_flags(p_tenant uuid)
  RETURNS jsonb
  LANGUAGE sql STABLE SECURITY DEFINER
  SET search_path = pg_catalog, platform
  AS $$ SELECT feature_flags FROM platform.tenants WHERE id = p_tenant $$;
REVOKE ALL ON FUNCTION platform.tenant_feature_flags(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION platform.tenant_feature_flags(uuid) TO tendline_rw;
