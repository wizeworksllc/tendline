-- TEN-06: a suspended agency's address says the agency is paused, not that no
-- agency uses it. Only the name and language a pause page needs; nothing else
-- about a suspended agency is served (public_branding still answers only for
-- onboarding and active agencies). A closed agency stays unknown.

CREATE FUNCTION platform.paused_agency(p_host text)
  RETURNS TABLE (display_name text, default_language text)
  LANGUAGE sql STABLE SECURITY DEFINER
  SET search_path = pg_catalog, platform
  AS $$
    SELECT coalesce(b.display_name, t.name), t.default_language
    FROM platform.tenant_domains d
    JOIN platform.tenants t ON t.id = d.tenant_id
    LEFT JOIN platform.tenant_branding b ON b.tenant_id = t.id
    WHERE d.host = lower(p_host)
      AND t.status = 'suspended'
  $$;
REVOKE ALL ON FUNCTION platform.paused_agency(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION platform.paused_agency(text) TO tendline_rw;
