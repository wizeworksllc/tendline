-- 0001 Tenancy core (TEN-01, TEN-02, PLAT-03)
--
-- Two schemas:
--   platform  operator data (tenants, domains). No tenant_id. Services cannot
--             read these tables; they call platform.resolve_tenant() instead.
--   app       tenant data. EVERY table has tenant_id NOT NULL, a composite
--             unique key (tenant_id, id) for composite foreign keys, and forced
--             row-level security keyed on app.current_tenant_id().
--
-- Services connect as a member of tendline_rw (NOBYPASSRLS). The owner runs
-- migrations; FORCE ROW LEVEL SECURITY makes RLS apply to the owner too.

CREATE SCHEMA platform;
CREATE SCHEMA app;

REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA app TO tendline_rw;
GRANT USAGE ON SCHEMA platform TO tendline_rw;  -- to call functions only; no table grants

-- The tenant of the current transaction, set by withTenant() with
-- set_config('app.tenant_id', ..., true). NULL when unset, so every policy
-- fails closed.
CREATE FUNCTION app.current_tenant_id() RETURNS uuid
  LANGUAGE sql STABLE
  AS $$ SELECT nullif(current_setting('app.tenant_id', true), '')::uuid $$;

-- ---------------------------------------------------------------------------
-- Platform tables
-- ---------------------------------------------------------------------------
CREATE TABLE platform.tenants (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug             text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9][a-z0-9-]{1,30}$'),
  name             text NOT NULL,
  status           text NOT NULL DEFAULT 'onboarding'
                     CHECK (status IN ('onboarding', 'active', 'suspended', 'closed')),
  plan             text,
  placement        text NOT NULL DEFAULT 'shared' CHECK (placement IN ('shared', 'dedicated')),
  database_ref     text,
  default_language text NOT NULL DEFAULT 'en' CHECK (default_language IN ('en', 'es')),
  time_zone        text NOT NULL DEFAULT 'America/Los_Angeles',
  feature_flags    jsonb NOT NULL DEFAULT '{}'::jsonb,
  auth_org_id      text UNIQUE,
  created_at       timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE platform.tenant_domains (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES platform.tenants (id),
  host               text NOT NULL UNIQUE CHECK (host = lower(host) AND host !~ '[/:\s]'),
  kind               text NOT NULL CHECK (kind IN ('app', 'field', 'portal', 'website', 'card')),
  is_primary         boolean NOT NULL DEFAULT false,
  verified_at        timestamptz,
  certificate_status text,
  created_at         timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX tenant_domains_one_primary_per_kind
  ON platform.tenant_domains (tenant_id, kind) WHERE is_primary;

-- Host to tenant (TEN-02). The only way a service reaches platform data.
-- SECURITY DEFINER with a pinned search_path; returns no row for an unknown
-- host, and the caller answers 404.
CREATE FUNCTION platform.resolve_tenant(p_host text)
  RETURNS TABLE (tenant_id uuid, tenant_slug text, tenant_status text, domain_kind text)
  LANGUAGE sql STABLE SECURITY DEFINER
  SET search_path = pg_catalog, platform
  AS $$
    SELECT t.id, t.slug, t.status, d.kind
    FROM platform.tenant_domains d
    JOIN platform.tenants t ON t.id = d.tenant_id
    WHERE d.host = lower(p_host)
  $$;
REVOKE ALL ON FUNCTION platform.resolve_tenant(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION platform.resolve_tenant(text) TO tendline_rw;

-- ---------------------------------------------------------------------------
-- The one way to make a table tenant-owned. Every app table calls it; the
-- catalog test fails the build for any app table that did not.
-- ---------------------------------------------------------------------------
CREATE PROCEDURE platform.make_tenant_owned(p_table regclass, p_grants text)
  LANGUAGE plpgsql
  AS $$
  BEGIN
    EXECUTE format('ALTER TABLE %s ENABLE ROW LEVEL SECURITY', p_table);
    EXECUTE format('ALTER TABLE %s FORCE ROW LEVEL SECURITY', p_table);
    EXECUTE format(
      'CREATE POLICY tenant_isolation ON %s USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id())',
      p_table);
    EXECUTE format('GRANT %s ON %s TO tendline_rw', p_grants, p_table);
  END
  $$;
REVOKE ALL ON PROCEDURE platform.make_tenant_owned(regclass, text) FROM PUBLIC;

-- ---------------------------------------------------------------------------
-- First tenant-owned tables
-- ---------------------------------------------------------------------------
CREATE TABLE app.regional_centers (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id      uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  name           text NOT NULL,
  short_name     text,
  ebilling_notes text,
  contact        jsonb NOT NULL DEFAULT '{}'::jsonb,
  active         boolean NOT NULL DEFAULT true,
  created_at     timestamptz NOT NULL DEFAULT now(),
  created_by     uuid,
  updated_at     timestamptz NOT NULL DEFAULT now(),
  updated_by     uuid,
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, name)
);
-- No DELETE: records are closed (active = false), never removed.
CALL platform.make_tenant_owned('app.regional_centers', 'SELECT, INSERT, UPDATE');

-- Append-only audit log (PLAT-03). Services may insert and read; nobody
-- updates or deletes, including the owner (trigger below).
CREATE TABLE app.audit_events (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  at         timestamptz NOT NULL DEFAULT now(),
  actor_id   uuid,
  actor_type text NOT NULL CHECK (actor_type IN ('staff', 'portal', 'platform', 'system')),
  action     text NOT NULL CHECK (action IN ('view', 'create', 'update', 'export', 'share', 'sign', 'sign_in', 'break_glass')),
  entity     text NOT NULL,
  entity_id  uuid,
  client_id  uuid,
  ip         inet,
  device_id  text,
  detail     jsonb NOT NULL DEFAULT '{}'::jsonb,
  UNIQUE (tenant_id, id)
);
CREATE INDEX audit_events_tenant_client_at ON app.audit_events (tenant_id, client_id, at DESC);
CALL platform.make_tenant_owned('app.audit_events', 'SELECT, INSERT');

CREATE FUNCTION app.reject_change() RETURNS trigger
  LANGUAGE plpgsql
  AS $$ BEGIN RAISE EXCEPTION '% is append-only', TG_TABLE_NAME USING ERRCODE = 'insufficient_privilege'; END $$;
CREATE TRIGGER audit_events_append_only
  BEFORE UPDATE OR DELETE ON app.audit_events
  FOR EACH ROW EXECUTE FUNCTION app.reject_change();
