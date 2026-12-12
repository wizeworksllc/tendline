-- TEN-03, TEN-04: the agency changes its own branding on Settings: Branding:
-- its short name and support contact, its two colours, and the words it uses
-- for the sidebar's pages. Branding lives with the operator's data in schema
-- platform, which the app role cannot write, so the API calls these functions.
-- Each changes one part of one agency's row, checks it, and sets edited_at
-- (0079), so the tenant import leaves the row alone from then on.

CREATE FUNCTION platform.set_agency_contact(
  p_tenant uuid, p_short_name text, p_support_email text, p_support_phone text, p_privacy_url text, p_terms_url text
) RETURNS void
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = pg_catalog, platform
  AS $$
BEGIN
  IF char_length(p_short_name) > 30 OR char_length(p_support_email) > 200 OR char_length(p_support_phone) > 40
     OR char_length(p_privacy_url) > 300 OR char_length(p_terms_url) > 300 THEN
    RAISE EXCEPTION 'a value is too long' USING ERRCODE = '22023';
  END IF;
  IF p_privacy_url !~ '^https://' OR p_terms_url !~ '^https://' THEN
    RAISE EXCEPTION 'pages must be https addresses' USING ERRCODE = '22023';
  END IF;
  UPDATE platform.tenant_branding
     SET short_name = p_short_name, support_email = p_support_email, support_phone = p_support_phone,
         privacy_url = p_privacy_url, terms_url = p_terms_url, edited_at = now(), updated_at = now()
   WHERE tenant_id = p_tenant;
  IF NOT FOUND THEN RAISE EXCEPTION 'unknown agency' USING ERRCODE = '22023'; END IF;
END $$;

-- The text colour on the primary colour comes with it: the API picks the one
-- that reads. A null accent goes back to the Tendline default.
CREATE FUNCTION platform.set_agency_colors(p_tenant uuid, p_primary text, p_primary_content text, p_accent text) RETURNS void
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = pg_catalog, platform
  AS $$
BEGIN
  IF p_primary !~ '^#[0-9a-f]{6}$' OR p_primary_content !~ '^#[0-9a-f]{6}$' OR p_accent !~ '^#[0-9a-f]{6}$' THEN
    RAISE EXCEPTION 'colours must be #rrggbb' USING ERRCODE = '22023';
  END IF;
  UPDATE platform.tenant_branding
     SET theme = jsonb_set(
           coalesce(theme, '{}'::jsonb) || jsonb_build_object('name', coalesce(theme->>'name', 'tenant')),
           '{tokens}',
           (coalesce(theme->'tokens', '{}'::jsonb) - '--color-accent')
             || jsonb_build_object('--color-primary', p_primary, '--color-primary-content', p_primary_content)
             || CASE WHEN p_accent IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('--color-accent', p_accent) END
         ),
         edited_at = now(), updated_at = now()
   WHERE tenant_id = p_tenant;
  IF NOT FOUND THEN RAISE EXCEPTION 'unknown agency' USING ERRCODE = '22023'; END IF;
END $$;

-- { "<key>": { "en": "...", "es": "..." } }. The API checks the keys.
CREATE FUNCTION platform.set_agency_terminology(p_tenant uuid, p_terminology jsonb) RETURNS void
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = pg_catalog, platform
  AS $$
BEGIN
  IF jsonb_typeof(p_terminology) <> 'object' OR octet_length(p_terminology::text) > 8000 THEN
    RAISE EXCEPTION 'terminology must be a small object' USING ERRCODE = '22023';
  END IF;
  UPDATE platform.tenant_branding SET terminology = p_terminology, edited_at = now(), updated_at = now() WHERE tenant_id = p_tenant;
  IF NOT FOUND THEN RAISE EXCEPTION 'unknown agency' USING ERRCODE = '22023'; END IF;
END $$;

REVOKE ALL ON FUNCTION platform.set_agency_contact(uuid, text, text, text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION platform.set_agency_colors(uuid, text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION platform.set_agency_terminology(uuid, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION platform.set_agency_contact(uuid, text, text, text, text, text) TO tendline_rw;
GRANT EXECUTE ON FUNCTION platform.set_agency_colors(uuid, text, text, text) TO tendline_rw;
GRANT EXECUTE ON FUNCTION platform.set_agency_terminology(uuid, jsonb) TO tendline_rw;
