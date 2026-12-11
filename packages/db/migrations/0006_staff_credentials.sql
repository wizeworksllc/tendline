-- 0006 Staff records and credentials (STAFF-01, STAFF-02, STAFF-03)
--
-- Which credentials an agency tracks, and which roles need them, is the
-- agency's configuration (tenants/<agency>/settings/credential-types.json),
-- never code. A renewal is a new credential row: the old one stays as the
-- record of what was on file and when.

ALTER TABLE app.staff
  ADD COLUMN phone         text,
  ADD COLUMN supervisor_id uuid CHECK (supervisor_id IS DISTINCT FROM id),
  ADD COLUMN languages     text[] NOT NULL DEFAULT '{English}',
  ADD COLUMN start_date    date,
  ADD FOREIGN KEY (tenant_id, supervisor_id) REFERENCES app.staff (tenant_id, id);

CREATE TABLE app.credential_types (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  name         text NOT NULL CHECK (length(name) BETWEEN 2 AND 80),
  -- Roles that must hold it. Empty: tracked when someone has one, never required.
  required_for text[] NOT NULL DEFAULT '{}'
                 CHECK (required_for <@ ARRAY['owner', 'operations', 'billing', 'bcba', 'consultant', 'crisis']),
  expires      boolean NOT NULL DEFAULT true,
  active       boolean NOT NULL DEFAULT true,
  created_at   timestamptz NOT NULL DEFAULT now(),
  created_by   uuid,
  updated_at   timestamptz NOT NULL DEFAULT now(),
  updated_by   uuid,
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, name)
);
CALL platform.make_tenant_owned('app.credential_types', 'SELECT, INSERT, UPDATE');

CREATE TABLE app.credentials (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  staff_id           uuid NOT NULL,
  credential_type_id uuid NOT NULL,
  number             text CHECK (length(number) <= 40),
  issued_on          date,
  expires_on         date CHECK (expires_on IS NULL OR issued_on IS NULL OR expires_on > issued_on),
  created_at         timestamptz NOT NULL DEFAULT now(),
  created_by         uuid,
  updated_at         timestamptz NOT NULL DEFAULT now(),
  updated_by         uuid,
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, staff_id) REFERENCES app.staff (tenant_id, id),
  FOREIGN KEY (tenant_id, credential_type_id) REFERENCES app.credential_types (tenant_id, id)
);
CREATE INDEX credentials_staff ON app.credentials (tenant_id, staff_id, credential_type_id, expires_on DESC);
-- No DELETE: a mistake is corrected in place (audited); an old credential stays on file.
CALL platform.make_tenant_owned('app.credentials', 'SELECT, INSERT, UPDATE');
