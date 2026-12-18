-- PLAT-12: a photo of a staff member, a client or a facility. One row per
-- person or place; a new photo replaces the row, so its ID (and the address the
-- apps open it at) changes with it. The picture is saved again as a square WebP
-- at upload, which drops what the camera kept in the file (D-50). The file is
-- in object storage under the agency's own folder, keyed by the row's ID only:
-- never a name.
--
-- A client's photo is client data. It follows the client's scope, as the
-- client's other records do (0031), and the API never sends it to the portal,
-- in an email or in a notice.
CREATE TABLE app.profile_photos (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  staff_id      uuid,
  client_id     uuid,
  facility_id   uuid,
  blob_key      text NOT NULL,
  content_type  text NOT NULL CHECK (content_type = 'image/webp'),
  size_bytes    integer NOT NULL CHECK (size_bytes BETWEEN 1 AND 2097152),
  sha256        text NOT NULL CHECK (sha256 ~ '^[0-9a-f]{64}$'),
  created_at    timestamptz NOT NULL DEFAULT now(),
  -- Null when uploaded under support access.
  created_by    uuid,
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, blob_key),
  UNIQUE (tenant_id, staff_id),
  UNIQUE (tenant_id, client_id),
  UNIQUE (tenant_id, facility_id),
  -- A photo is of one person or one place.
  CHECK (num_nonnulls(staff_id, client_id, facility_id) = 1),
  CHECK (blob_key = 'tenants/' || tenant_id || '/photos/' || id),
  FOREIGN KEY (tenant_id, staff_id) REFERENCES app.staff (tenant_id, id),
  FOREIGN KEY (tenant_id, client_id) REFERENCES app.clients (tenant_id, id),
  FOREIGN KEY (tenant_id, facility_id) REFERENCES app.facilities (tenant_id, id),
  FOREIGN KEY (tenant_id, created_by) REFERENCES app.staff (tenant_id, id)
);
CALL platform.make_tenant_owned('app.profile_photos', 'SELECT, INSERT, DELETE');

-- A client's photo is seen by those who see the client, and changed by those whose own client it is.
CREATE POLICY client_scope ON app.profile_photos AS RESTRICTIVE
  USING (client_id IS NULL OR app.client_in_scope(client_id))
  WITH CHECK (client_id IS NULL OR app.client_is_own(client_id));
