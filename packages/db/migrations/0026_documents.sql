-- 0026 Files on a client's record (CLIENT-07, PORTAL)
--
-- A document is a file uploaded to the record: a consent, an authorization
-- letter from the Regional Center, an assessment, a referral packet. Plans are
-- their own tables (0010); the Documents tab lists them beside these. The file
-- itself is in object storage under tenants/<tenant_id>/, keyed by IDs only;
-- this row holds what it is. The family sees a document only once staff choose
-- to share it (family_can_see). Removing a document archives it: the file and
-- the row stay for the retention period. Every open is an audit event.

CREATE TABLE app.documents (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  client_id     uuid NOT NULL,
  kind          text NOT NULL CHECK (kind IN ('consent', 'authorization', 'assessment', 'referral', 'report', 'other')),
  title         text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 160),
  -- As uploaded, for the download name. Never part of the storage key.
  file_name     text NOT NULL CHECK (char_length(file_name) BETWEEN 1 AND 200),
  content_type  text NOT NULL CHECK (content_type IN ('application/pdf', 'image/jpeg', 'image/png', 'image/heic')),
  size_bytes    integer NOT NULL CHECK (size_bytes BETWEEN 1 AND 20971520),
  sha256        text NOT NULL CHECK (sha256 ~ '^[0-9a-f]{64}$'),
  blob_key      text NOT NULL,
  family_can_see boolean NOT NULL DEFAULT false,
  uploaded_at   timestamptz NOT NULL DEFAULT now(),
  uploaded_by   uuid,
  archived_at   timestamptz,
  updated_at    timestamptz NOT NULL DEFAULT now(),
  updated_by    uuid,
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, blob_key),
  FOREIGN KEY (tenant_id, client_id) REFERENCES app.clients (tenant_id, id),
  -- The key is this row's own IDs, under the agency's own folder: never a name.
  CHECK (blob_key = 'tenants/' || tenant_id || '/clients/' || client_id || '/documents/' || id)
);
CREATE INDEX documents_client ON app.documents (tenant_id, client_id) WHERE archived_at IS NULL;
CALL platform.make_tenant_owned('app.documents', 'SELECT, INSERT, UPDATE');
