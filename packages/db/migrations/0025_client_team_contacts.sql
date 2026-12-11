-- 0025 A client's team and contacts (CLIENT-01, CLIENT-05)
--
-- The team: who works on the client besides their BCBA supervisor (still
-- clients.bcba_id): consultants, crisis line backups and other BCBAs, each with
-- a role on the case and the dates they were on it. Leaving the team sets
-- ended_on and keeps the row, so the record shows who was on the case when.
-- Every change is an audit event (CLIENT-05: changes logged). The team decides
-- who sees the client's full name once sign-in names the user (PLAT-01).
--
-- Contacts: the people and places the agency may reach about the client. A
-- guardian, parent or conservator speaks for the client. Anyone else needs a
-- signed release before they are told anything, and the release has an end
-- date. How each may be reached is a list of methods; texts never name the
-- client or their care (hipaa-compliance.md). A removed contact is archived,
-- not deleted.

CREATE TABLE app.client_team (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  client_id  uuid NOT NULL,
  staff_id   uuid NOT NULL,
  role       text NOT NULL CHECK (role IN ('consultant', 'crisis_backup', 'bcba')),
  -- What they do on this case, in a few words: "Weekday visits".
  note       text NOT NULL DEFAULT '' CHECK (char_length(note) <= 120),
  started_on date NOT NULL DEFAULT current_date,
  ended_on   date CHECK (ended_on >= started_on),
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  ended_by   uuid,
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, client_id) REFERENCES app.clients (tenant_id, id),
  FOREIGN KEY (tenant_id, staff_id) REFERENCES app.staff (tenant_id, id)
);
-- One current place on a team per person and role.
CREATE UNIQUE INDEX client_team_current ON app.client_team (tenant_id, client_id, staff_id, role) WHERE ended_on IS NULL;
CREATE INDEX client_team_staff ON app.client_team (tenant_id, staff_id) WHERE ended_on IS NULL;
CALL platform.make_tenant_owned('app.client_team', 'SELECT, INSERT, UPDATE');

CREATE TABLE app.client_contacts (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  client_id          uuid NOT NULL,
  name               text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  relationship       text NOT NULL CHECK (relationship IN ('guardian', 'parent', 'conservator', 'family', 'facility', 'school', 'other')),
  -- More about who they are: "Aunt", "Ms. Carter, case manager", "Weekdays 8 to 2".
  detail             text NOT NULL DEFAULT '' CHECK (char_length(detail) <= 120),
  phone              text CHECK (phone ~ '^\+?[0-9 ().-]{7,20}$'),
  email              text CHECK (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' AND char_length(email) <= 254),
  language           text NOT NULL DEFAULT 'en' CHECK (language ~ '^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$'),
  contact_by         text[] NOT NULL DEFAULT '{}' CHECK (contact_by <@ ARRAY['text', 'call', 'email']::text[]),
  -- The last day a signed release lets the agency share with them. Not used
  -- for a guardian, parent or conservator, who speak for the client.
  release_expires_on date,
  archived_at        timestamptz,
  created_at         timestamptz NOT NULL DEFAULT now(),
  created_by         uuid,
  updated_at         timestamptz NOT NULL DEFAULT now(),
  updated_by         uuid,
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, client_id) REFERENCES app.clients (tenant_id, id),
  CHECK (phone IS NOT NULL OR email IS NOT NULL),
  -- A way to reach them must be one the agency has the details for.
  CHECK (NOT ('text' = ANY (contact_by) OR 'call' = ANY (contact_by)) OR phone IS NOT NULL),
  CHECK (NOT ('email' = ANY (contact_by)) OR email IS NOT NULL),
  CHECK (relationship NOT IN ('guardian', 'parent', 'conservator') OR release_expires_on IS NULL)
);
CREATE INDEX client_contacts_client ON app.client_contacts (tenant_id, client_id) WHERE archived_at IS NULL;
CALL platform.make_tenant_owned('app.client_contacts', 'SELECT, INSERT, UPDATE');
