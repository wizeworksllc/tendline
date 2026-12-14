-- PLAT-01, TEN-03 (D-60): the sign-in pages show a panel beside the form in the
-- agency's colour: its logo at the height it chose, a line it writes in English
-- and Spanish, a photo it uploads, and who to ask when someone cannot sign in.
-- The height and the line are public branding, kept with the rest of it in
-- platform.tenant_branding; the photo is a site image like the website's.

ALTER TABLE platform.tenant_branding
  ADD COLUMN sign_in_logo_height smallint CHECK (sign_in_logo_height BETWEEN 32 AND 96),
  ADD COLUMN sign_in_line_en text CHECK (char_length(sign_in_line_en) BETWEEN 1 AND 160),
  ADD COLUMN sign_in_line_es text CHECK (char_length(sign_in_line_es) BETWEEN 1 AND 160),
  ADD CONSTRAINT tenant_branding_sign_in_line_both CHECK ((sign_in_line_en IS NULL) = (sign_in_line_es IS NULL));

-- The answer gains columns, so the function is made again. The consultant
-- app's main address comes with it, for "On your phone?" on the staff sign-in.
DROP FUNCTION platform.public_branding(text);
CREATE FUNCTION platform.public_branding(p_host text)
  RETURNS TABLE (
    tenant_id           uuid,
    tenant_slug         text,
    tenant_status       text,
    domain_kind         text,
    default_language    text,
    display_name        text,
    short_name          text,
    theme               jsonb,
    logo_light          text,
    logo_dark           text,
    mark                text,
    support_email       text,
    support_phone       text,
    crisis_line_number  text,
    privacy_url         text,
    terms_url           text,
    terminology         jsonb,
    sign_in_logo_height smallint,
    sign_in_line_en     text,
    sign_in_line_es     text,
    field_host          text
  )
  LANGUAGE sql STABLE SECURITY DEFINER
  SET search_path = pg_catalog, platform
  AS $$
    SELECT t.id, t.slug, t.status, d.kind, t.default_language,
           coalesce(b.display_name, t.name), b.short_name, coalesce(b.theme, '{}'::jsonb),
           b.logo_light, b.logo_dark, b.mark, b.support_email, b.support_phone,
           b.crisis_line_number, b.privacy_url, b.terms_url, coalesce(b.terminology, '{}'::jsonb),
           b.sign_in_logo_height, b.sign_in_line_en, b.sign_in_line_es,
           (SELECT f.host FROM platform.tenant_domains f WHERE f.tenant_id = t.id AND f.kind = 'field' AND f.is_primary)
    FROM platform.tenant_domains d
    JOIN platform.tenants t ON t.id = d.tenant_id
    LEFT JOIN platform.tenant_branding b ON b.tenant_id = t.id
    WHERE d.host = lower(p_host)
      AND t.status IN ('onboarding', 'active')
  $$;
REVOKE ALL ON FUNCTION platform.public_branding(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION platform.public_branding(text) TO tendline_rw;

-- Settings: Branding changes them through this, as 0080's functions do. A null
-- height keeps the standard size; both lines or neither.
CREATE FUNCTION platform.set_agency_sign_in(p_tenant uuid, p_logo_height integer, p_line_en text, p_line_es text) RETURNS void
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = pg_catalog, platform
  AS $$
BEGIN
  IF p_logo_height IS NOT NULL AND (p_logo_height < 32 OR p_logo_height > 96) THEN
    RAISE EXCEPTION 'the logo height must be 32 to 96 pixels' USING ERRCODE = '22023';
  END IF;
  IF char_length(p_line_en) > 160 OR char_length(p_line_es) > 160 THEN
    RAISE EXCEPTION 'a line is too long' USING ERRCODE = '22023';
  END IF;
  IF (nullif(p_line_en, '') IS NULL) <> (nullif(p_line_es, '') IS NULL) THEN
    RAISE EXCEPTION 'write the line in English and in Spanish, or neither' USING ERRCODE = '22023';
  END IF;
  UPDATE platform.tenant_branding
     SET sign_in_logo_height = p_logo_height, sign_in_line_en = nullif(p_line_en, ''), sign_in_line_es = nullif(p_line_es, ''),
         edited_at = now(), updated_at = now()
   WHERE tenant_id = p_tenant;
  IF NOT FOUND THEN RAISE EXCEPTION 'unknown agency' USING ERRCODE = '22023'; END IF;
END $$;
REVOKE ALL ON FUNCTION platform.set_agency_sign_in(uuid, integer, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION platform.set_agency_sign_in(uuid, integer, text, text) TO tendline_rw;

-- The sign-in photo is a site image in its own place, with a photo's rules
-- (a picture with a size, described in both languages).
ALTER TABLE app.site_images DROP CONSTRAINT site_images_slot_check;
ALTER TABLE app.site_images ADD CONSTRAINT site_images_slot_check CHECK (slot IN (
  'logo', 'logo_dark', 'icon', 'wordmark', 'wordmark_dark',
  'hero', 'service_crisis', 'service_fbs', 'service_consulting', 'service_training',
  'sign_in', 'portrait'));
