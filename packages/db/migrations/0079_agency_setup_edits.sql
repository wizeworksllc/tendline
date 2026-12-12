-- PLAT-07: the agency changes its own name people see, crisis line, time zone
-- and default language on Settings: General. They live with the operator's
-- data in schema platform, which the app role cannot write, so the API calls
-- this one function. It changes only those four values of one agency, checks
-- them, and marks them as changed in the app: the tenant import then leaves
-- them alone (settings_edited_at, edited_at).
ALTER TABLE platform.tenants ADD COLUMN settings_edited_at timestamptz;
ALTER TABLE platform.tenant_branding ADD COLUMN edited_at timestamptz;

CREATE FUNCTION platform.set_agency_setup(
  p_tenant uuid,
  p_display_name text,
  p_crisis_line text,
  p_time_zone text,
  p_default_language text
) RETURNS void
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = pg_catalog, platform
  AS $$
BEGIN
  IF p_display_name IS NULL OR char_length(btrim(p_display_name)) NOT BETWEEN 1 AND 120 THEN
    RAISE EXCEPTION 'name people see must be 1 to 120 characters' USING ERRCODE = '22023';
  END IF;
  IF p_crisis_line IS NOT NULL AND char_length(p_crisis_line) > 40 THEN
    RAISE EXCEPTION 'crisis line must be 40 characters or fewer' USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_timezone_names WHERE name = p_time_zone) THEN
    RAISE EXCEPTION 'unknown time zone' USING ERRCODE = '22023';
  END IF;
  UPDATE platform.tenants
     SET time_zone = p_time_zone, default_language = p_default_language, settings_edited_at = now()
   WHERE id = p_tenant;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'unknown agency' USING ERRCODE = '22023';
  END IF;
  INSERT INTO platform.tenant_branding (tenant_id, display_name, crisis_line_number, edited_at)
  VALUES (p_tenant, btrim(p_display_name), nullif(btrim(p_crisis_line), ''), now())
  ON CONFLICT (tenant_id) DO UPDATE
    SET display_name = excluded.display_name, crisis_line_number = excluded.crisis_line_number, edited_at = now(), updated_at = now();
END $$;
REVOKE ALL ON FUNCTION platform.set_agency_setup(uuid, text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION platform.set_agency_setup(uuid, text, text, text, text) TO tendline_rw;
