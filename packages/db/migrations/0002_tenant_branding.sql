-- 0002 Tenant branding (TEN-03)
--
-- Branding is PUBLIC by nature: the sign-in page, the referral form and the
-- card landing page paint themselves before anyone signs in. So it lives with
-- the operator's data in schema platform, and the services read it only
-- through platform.public_branding(host): one row per known host, nothing for
-- an unknown one. No client data is ever stored here.
--
-- `theme` is a Silica UI Theme object ({ name, tokens, dark?, fonts? }), so the
-- front ends turn it into CSS with themeTokenCss() at request time and a new
-- agency's look needs no rebuild.

CREATE TABLE platform.tenant_branding (
  tenant_id          uuid PRIMARY KEY REFERENCES platform.tenants (id),
  display_name       text NOT NULL,
  short_name         text,
  theme              jsonb NOT NULL DEFAULT '{}'::jsonb,
  logo_light         text,
  logo_dark          text,
  mark               text,
  support_email      text,
  support_phone      text,
  crisis_line_number text,
  privacy_url        text,
  terms_url          text,
  terminology        jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at         timestamptz NOT NULL DEFAULT now()
);

CREATE FUNCTION platform.public_branding(p_host text)
  RETURNS TABLE (
    tenant_id          uuid,
    tenant_slug        text,
    tenant_status      text,
    domain_kind        text,
    default_language   text,
    display_name       text,
    short_name         text,
    theme              jsonb,
    logo_light         text,
    logo_dark          text,
    mark               text,
    support_email      text,
    support_phone      text,
    crisis_line_number text,
    privacy_url        text,
    terms_url          text,
    terminology        jsonb
  )
  LANGUAGE sql STABLE SECURITY DEFINER
  SET search_path = pg_catalog, platform
  AS $$
    SELECT t.id, t.slug, t.status, d.kind, t.default_language,
           coalesce(b.display_name, t.name), b.short_name, coalesce(b.theme, '{}'::jsonb),
           b.logo_light, b.logo_dark, b.mark, b.support_email, b.support_phone,
           b.crisis_line_number, b.privacy_url, b.terms_url, coalesce(b.terminology, '{}'::jsonb)
    FROM platform.tenant_domains d
    JOIN platform.tenants t ON t.id = d.tenant_id
    LEFT JOIN platform.tenant_branding b ON b.tenant_id = t.id
    WHERE d.host = lower(p_host)
      AND t.status IN ('onboarding', 'active')
  $$;
REVOKE ALL ON FUNCTION platform.public_branding(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION platform.public_branding(text) TO tendline_rw;
