-- 0019 The agency's own domains, for Settings > Branding (TEN-03)
-- The app role cannot read platform.tenant_domains. This returns only the
-- domains of the agency the transaction runs as, so one agency never sees
-- another's.

CREATE FUNCTION platform.current_tenant_domains()
  RETURNS TABLE (host text, kind text, is_primary boolean, verified boolean)
  LANGUAGE sql STABLE SECURITY DEFINER
  SET search_path = pg_catalog, platform
  AS $$
    SELECT d.host, d.kind, d.is_primary, d.verified_at IS NOT NULL
    FROM platform.tenant_domains d
    WHERE d.tenant_id = app.current_tenant_id()
    ORDER BY d.is_primary DESC, d.kind, d.host
  $$;
REVOKE ALL ON FUNCTION platform.current_tenant_domains() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION platform.current_tenant_domains() TO tendline_rw;
