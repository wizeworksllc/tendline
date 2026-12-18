-- STAFF-05: files on a staff member's record: an offer letter, an ID, a
-- training certificate, a license. The same rules as a client's documents
-- (0026, CLIENT-07): the file is in object storage under the agency's own
-- folder, keyed by IDs only; its type is read from its bytes; it is opened
-- only through the API, and each open is audited. Removing one archives it.
--
-- Owner and Operations see and change every staff member's files. Anyone else
-- sees only their own, and changes none. The API checks this too; the policy
-- holds it in the database.

-- The office: the person's roles include Owner or Operations. Work with no
-- person (the seed, jobs) counts as the office; a portal session never does.
CREATE FUNCTION app.is_office() RETURNS boolean
  LANGUAGE sql STABLE
  AS $$
    SELECT coalesce(current_setting('app.portal', true), '') <> 'on'
       AND (coalesce(current_setting('app.roles', true), '') = ''
            OR string_to_array(current_setting('app.roles', true), ',') && ARRAY['owner', 'operations'])
  $$;
GRANT EXECUTE ON FUNCTION app.is_office() TO tendline_rw;

CREATE TABLE app.staff_documents (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  staff_id      uuid NOT NULL,
  kind          text NOT NULL CHECK (kind IN ('offer_letter', 'id', 'certificate', 'license', 'background_check', 'tax_form', 'other')),
  title         text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 160),
  -- As uploaded, for the download name. Never part of the storage key.
  file_name     text NOT NULL CHECK (char_length(file_name) BETWEEN 1 AND 200),
  content_type  text NOT NULL CHECK (content_type IN ('application/pdf', 'image/jpeg', 'image/png', 'image/heic')),
  size_bytes    integer NOT NULL CHECK (size_bytes BETWEEN 1 AND 20971520),
  sha256        text NOT NULL CHECK (sha256 ~ '^[0-9a-f]{64}$'),
  blob_key      text NOT NULL,
  -- A plain calendar day (D-26), for an ID or a certificate that runs out.
  expires_on    date,
  uploaded_at   timestamptz NOT NULL DEFAULT now(),
  uploaded_by   uuid,
  archived_at   timestamptz,
  updated_at    timestamptz NOT NULL DEFAULT now(),
  updated_by    uuid,
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, blob_key),
  FOREIGN KEY (tenant_id, staff_id) REFERENCES app.staff (tenant_id, id),
  -- The key is this row's own IDs, under the agency's own folder: never a name.
  CHECK (blob_key = 'tenants/' || tenant_id || '/staff/' || staff_id || '/documents/' || id)
);
CREATE INDEX staff_documents_staff ON app.staff_documents (tenant_id, staff_id) WHERE archived_at IS NULL;
CALL platform.make_tenant_owned('app.staff_documents', 'SELECT, INSERT, UPDATE');

CREATE POLICY staff_scope ON app.staff_documents AS RESTRICTIVE
  USING (app.is_office() OR staff_id = app.current_staff_id())
  WITH CHECK (app.is_office());
