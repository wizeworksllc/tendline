-- 0030 Sign-in (PLAT-01, PORTAL-01, TEN-02)
--
-- A third schema, auth, holds Better Auth's own tables: who can sign in, their
-- sessions, password hashes, second factors and one-time codes (D-14). It
-- holds no client data. A person is one auth user; each agency is one
-- organization whose id is the tenant's id, and a membership says the person
-- may sign in to that agency. A session names the agency it was made on, and
-- the API refuses it on any other agency's address (TEN-02).
--
-- Services read and write these tables directly (Better Auth needs to find a
-- person by email before it knows anything else), so there is no row-level
-- security here; tenant data stays in app, where it always was.

CREATE SCHEMA auth;
GRANT USAGE ON SCHEMA auth TO tendline_rw;

CREATE TABLE auth."user" (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name               text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  email              text NOT NULL UNIQUE CHECK (email = lower(email) AND char_length(email) <= 254),
  email_verified     boolean NOT NULL DEFAULT false,
  image              text,
  two_factor_enabled boolean NOT NULL DEFAULT false,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE auth.organization (
  -- The tenant's own id: one organization per agency, made with the tenant.
  id         uuid PRIMARY KEY REFERENCES platform.tenants (id),
  name       text NOT NULL,
  slug       text NOT NULL UNIQUE,
  logo       text,
  metadata   text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE auth.member (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES auth.organization (id),
  user_id         uuid NOT NULL REFERENCES auth."user" (id) ON DELETE CASCADE,
  -- staff: signs in to the staff and consultant apps. portal: a family or
  -- facility contact, who signs in to the portal only.
  role            text NOT NULL CHECK (role IN ('staff', 'portal')),
  created_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, user_id)
);

CREATE TABLE auth.session (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id                uuid NOT NULL REFERENCES auth."user" (id) ON DELETE CASCADE,
  token                  text NOT NULL UNIQUE,
  expires_at             timestamptz NOT NULL,
  ip_address             text,
  user_agent             text,
  active_organization_id uuid REFERENCES auth.organization (id),
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX session_user_id ON auth.session (user_id);

CREATE TABLE auth.account (
  id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id                  uuid NOT NULL REFERENCES auth."user" (id) ON DELETE CASCADE,
  account_id               text NOT NULL,
  provider_id              text NOT NULL,
  access_token             text,
  refresh_token            text,
  id_token                 text,
  access_token_expires_at  timestamptz,
  refresh_token_expires_at timestamptz,
  scope                    text,
  password                 text,
  created_at               timestamptz NOT NULL DEFAULT now(),
  updated_at               timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider_id, account_id)
);
CREATE INDEX account_user ON auth.account (user_id);

CREATE TABLE auth.verification (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  identifier text NOT NULL,
  value      text NOT NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX verification_identifier ON auth.verification (identifier);

CREATE TABLE auth.invitation (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES auth.organization (id),
  email           text NOT NULL,
  role            text,
  status          text NOT NULL DEFAULT 'pending',
  expires_at      timestamptz NOT NULL,
  inviter_id      uuid NOT NULL REFERENCES auth."user" (id) ON DELETE CASCADE,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE auth.two_factor (
  id                        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id                   uuid NOT NULL REFERENCES auth."user" (id) ON DELETE CASCADE,
  secret                    text NOT NULL,
  backup_codes              text NOT NULL,
  verified                  boolean NOT NULL DEFAULT true,
  failed_verification_count integer NOT NULL DEFAULT 0,
  locked_until              timestamptz
);
CREATE INDEX two_factor_user ON auth.two_factor (user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA auth TO tendline_rw;

-- Every agency that exists now gets its organization; import-tenants adds one
-- for each new agency.
INSERT INTO auth.organization (id, name, slug) SELECT id, name, slug FROM platform.tenants;
UPDATE platform.tenants SET auth_org_id = id::text WHERE auth_org_id IS NULL;

-- A staff member's sign-in. Empty until they are invited; one person is staff
-- at most once per agency.
ALTER TABLE app.staff
  ADD COLUMN user_id uuid REFERENCES auth."user" (id),
  ADD CONSTRAINT staff_tenant_user_key UNIQUE (tenant_id, user_id);

-- A family or facility contact's sign-in to the portal (PORTAL-01). The same
-- person may be a contact for more than one client, so many rows can share
-- one user_id.
ALTER TABLE app.client_contacts
  ADD COLUMN user_id uuid REFERENCES auth."user" (id),
  ADD COLUMN portal_invited_at timestamptz,
  ADD CONSTRAINT client_contacts_portal_user CHECK (user_id IS NULL OR portal_invited_at IS NOT NULL);
CREATE INDEX client_contacts_user ON app.client_contacts (tenant_id, user_id) WHERE user_id IS NOT NULL;
