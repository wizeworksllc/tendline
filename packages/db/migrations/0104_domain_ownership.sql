-- TEN-02, TEN-06: an agency's Owner adds the agency's own web addresses on
-- Settings: Domains, and the console uses the same steps. An address answers
-- (a certificate, a route, branding) only once DNS proves the agency holds it:
-- a TXT record at _tendline.<host> with the address's own token, and a CNAME
-- (or, for a bare domain, an A record) pointing at Tendline's edge.
--
-- 1. Each address gets its token and the result of its last DNS check.
-- 2. Two agencies may both have added an address while neither has proved it;
--    only one can hold it verified. So an address is unique per agency, and
--    unique across agencies once verified. Nobody can sit on a name they don't
--    hold, and the one who proves it first keeps it.
-- 3. Every lookup by host (routing, the certificate check, public branding,
--    the paused page) answers for a verified address only.
-- 4. The Owner's changes go through functions scoped to the agency the
--    transaction runs as, like 0019 and 0080: the app role still cannot touch
--    platform.tenant_domains outside an operator's session.

ALTER TABLE platform.tenant_domains
  ADD COLUMN verify_token   text NOT NULL DEFAULT replace(gen_random_uuid()::text, '-', '') CHECK (verify_token ~ '^[a-z0-9]{16,64}$'),
  ADD COLUMN checked_at     timestamptz,
  ADD COLUMN check_state    text CHECK (check_state IN ('connected', 'waiting', 'wrong')),
  ADD COLUMN check_problems jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(check_problems) = 'array');

-- Addresses Tendline made itself (verified when added) and addresses already checked count as connected.
UPDATE platform.tenant_domains SET check_state = 'connected', checked_at = verified_at WHERE verified_at IS NOT NULL;

ALTER TABLE platform.tenant_domains DROP CONSTRAINT tenant_domains_host_key;
CREATE UNIQUE INDEX tenant_domains_tenant_host ON platform.tenant_domains (tenant_id, host);
CREATE UNIQUE INDEX tenant_domains_verified_host ON platform.tenant_domains (host) WHERE verified_at IS NOT NULL;

-- ---------------------------------------------------------------------------
-- Lookups by host: verified addresses only.

CREATE OR REPLACE FUNCTION platform.resolve_tenant(p_host text)
  RETURNS TABLE (tenant_id uuid, tenant_slug text, tenant_status text, domain_kind text)
  LANGUAGE sql STABLE SECURITY DEFINER
  SET search_path = pg_catalog, platform
  AS $$
    SELECT t.id, t.slug, t.status, d.kind
    FROM platform.tenant_domains d
    JOIN platform.tenants t ON t.id = d.tenant_id
    WHERE d.host = lower(p_host)
      AND d.verified_at IS NOT NULL
  $$;

CREATE OR REPLACE FUNCTION platform.paused_agency(p_host text)
  RETURNS TABLE (display_name text, default_language text)
  LANGUAGE sql STABLE SECURITY DEFINER
  SET search_path = pg_catalog, platform
  AS $$
    SELECT coalesce(b.display_name, t.name), t.default_language
    FROM platform.tenant_domains d
    JOIN platform.tenants t ON t.id = d.tenant_id
    LEFT JOIN platform.tenant_branding b ON b.tenant_id = t.id
    WHERE d.host = lower(p_host)
      AND d.verified_at IS NOT NULL
      AND t.status = 'suspended'
  $$;

CREATE OR REPLACE FUNCTION platform.public_branding(p_host text)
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
           (SELECT f.host FROM platform.tenant_domains f
             WHERE f.tenant_id = t.id AND f.kind = 'field' AND f.is_primary AND f.verified_at IS NOT NULL)
    FROM platform.tenant_domains d
    JOIN platform.tenants t ON t.id = d.tenant_id
    LEFT JOIN platform.tenant_branding b ON b.tenant_id = t.id
    WHERE d.host = lower(p_host)
      AND d.verified_at IS NOT NULL
      AND t.status IN ('onboarding', 'active')
  $$;

-- Links in email and on pages go to a working address first.
CREATE OR REPLACE FUNCTION platform.current_tenant_domains()
  RETURNS TABLE (host text, kind text, is_primary boolean, verified boolean)
  LANGUAGE sql STABLE SECURITY DEFINER
  SET search_path = pg_catalog, platform
  AS $$
    SELECT d.host, d.kind, d.is_primary, d.verified_at IS NOT NULL
    FROM platform.tenant_domains d
    WHERE d.tenant_id = app.current_tenant_id()
    ORDER BY d.verified_at IS NOT NULL DESC, d.is_primary DESC, d.kind, d.host
  $$;

-- ---------------------------------------------------------------------------
-- The Owner's own addresses (Settings: Domains). Each acts on the agency the
-- transaction runs as, and on nothing else.

CREATE FUNCTION platform.agency_domains()
  RETURNS TABLE (id uuid, host text, kind text, is_primary boolean, verified_at timestamptz, verify_token text,
                 checked_at timestamptz, check_state text, check_problems jsonb, created_at timestamptz)
  LANGUAGE sql STABLE SECURITY DEFINER
  SET search_path = pg_catalog, platform
  AS $$
    SELECT d.id, d.host, d.kind, d.is_primary, d.verified_at, d.verify_token, d.checked_at, d.check_state, d.check_problems, d.created_at
    FROM platform.tenant_domains d
    WHERE d.tenant_id = app.current_tenant_id()
    ORDER BY d.kind, d.is_primary DESC, d.host
  $$;

-- True when another agency holds this address verified. Says nothing else about who.
CREATE FUNCTION platform.domain_held_elsewhere(p_host text) RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER
  SET search_path = pg_catalog, platform
  AS $$
    SELECT EXISTS (SELECT 1 FROM platform.tenant_domains d
                    WHERE d.host = lower(p_host) AND d.verified_at IS NOT NULL
                      AND d.tenant_id IS DISTINCT FROM app.current_tenant_id())
  $$;

-- An Owner adds the staff app, consultant app, portal or website address. Never verified here.
CREATE FUNCTION platform.agency_add_domain(p_host text, p_kind text) RETURNS uuid
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = pg_catalog, platform
  AS $$
DECLARE
  v_tenant uuid := app.current_tenant_id();
  v_id uuid;
BEGIN
  IF v_tenant IS NULL THEN RAISE EXCEPTION 'no agency' USING ERRCODE = '42501'; END IF;
  IF p_kind NOT IN ('app', 'field', 'portal', 'website') THEN RAISE EXCEPTION 'unknown app' USING ERRCODE = '22023'; END IF;
  INSERT INTO platform.tenant_domains (tenant_id, host, kind, is_primary)
  VALUES (v_tenant, lower(p_host), p_kind,
          NOT EXISTS (SELECT 1 FROM platform.tenant_domains WHERE tenant_id = v_tenant AND kind = p_kind AND is_primary))
  RETURNING id INTO v_id;
  RETURN v_id;
END $$;

-- The result of a DNS check the API made. 'connected' verifies the address; a
-- verified address stays verified. Returns true when this check verified it.
CREATE FUNCTION platform.agency_record_domain_check(p_id uuid, p_state text, p_problems jsonb) RETURNS boolean
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = pg_catalog, platform
  AS $$
DECLARE
  v_was timestamptz;
BEGIN
  SELECT verified_at INTO v_was FROM platform.tenant_domains WHERE id = p_id AND tenant_id = app.current_tenant_id() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'no such address' USING ERRCODE = 'P0002'; END IF;
  UPDATE platform.tenant_domains
     SET checked_at = now(), check_state = p_state, check_problems = p_problems,
         verified_at = CASE WHEN p_state = 'connected' THEN coalesce(verified_at, now()) ELSE verified_at END
   WHERE id = p_id;
  RETURN v_was IS NULL AND p_state = 'connected';
END $$;

-- An Owner removes an address. A live agency keeps one working staff app
-- address. The next address of the kind (a verified one first) becomes main.
-- Returns the host removed.
CREATE FUNCTION platform.agency_remove_domain(p_id uuid) RETURNS text
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = pg_catalog, platform
  AS $$
DECLARE
  v_tenant uuid := app.current_tenant_id();
  d platform.tenant_domains;
  v_next uuid;
BEGIN
  SELECT * INTO d FROM platform.tenant_domains WHERE id = p_id AND tenant_id = v_tenant FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'no such address' USING ERRCODE = 'P0002'; END IF;
  IF d.kind = 'app' AND d.verified_at IS NOT NULL
     AND (SELECT status FROM platform.tenants WHERE id = v_tenant) = 'active'
     AND NOT EXISTS (SELECT 1 FROM platform.tenant_domains
                      WHERE tenant_id = v_tenant AND kind = 'app' AND id <> d.id AND verified_at IS NOT NULL) THEN
    RAISE EXCEPTION 'last staff app address' USING ERRCODE = '23514';
  END IF;
  DELETE FROM platform.tenant_domains WHERE id = d.id;
  IF d.is_primary THEN
    SELECT id INTO v_next FROM platform.tenant_domains
     WHERE tenant_id = v_tenant AND kind = d.kind
     ORDER BY verified_at IS NOT NULL DESC, created_at LIMIT 1;
    IF v_next IS NOT NULL THEN UPDATE platform.tenant_domains SET is_primary = true WHERE id = v_next; END IF;
  END IF;
  RETURN d.host;
END $$;

REVOKE ALL ON FUNCTION platform.agency_domains() FROM PUBLIC;
REVOKE ALL ON FUNCTION platform.domain_held_elsewhere(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION platform.agency_add_domain(text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION platform.agency_record_domain_check(uuid, text, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION platform.agency_remove_domain(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION platform.agency_domains() TO tendline_rw;
GRANT EXECUTE ON FUNCTION platform.domain_held_elsewhere(text) TO tendline_rw;
GRANT EXECUTE ON FUNCTION platform.agency_add_domain(text, text) TO tendline_rw;
GRANT EXECUTE ON FUNCTION platform.agency_record_domain_check(uuid, text, jsonb) TO tendline_rw;
GRANT EXECUTE ON FUNCTION platform.agency_remove_domain(uuid) TO tendline_rw;

-- ---------------------------------------------------------------------------
-- The console's log gains a DNS check and the steps sent to someone's IT.
ALTER TABLE platform.operator_events DROP CONSTRAINT operator_events_action_check;
ALTER TABLE platform.operator_events ADD CONSTRAINT operator_events_action_check CHECK (action IN (
  'tenant_created', 'tenant_renamed', 'plan_changed', 'flag_changed', 'went_live',
  'domain_added', 'domain_verified', 'domain_checked', 'domain_steps_sent', 'domain_made_main', 'domain_removed',
  'owner_invited',
  'request_made', 'request_approved', 'request_declined', 'access_ended',
  'restore_test_logged', 'walkthrough_answered'));
