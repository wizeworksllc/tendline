-- 0194 Import matches the file's own columns (D-176; PLAT-13)
--
-- A person uploads their own spreadsheet and says which Tendline column each
-- of its columns goes into. The last choice for each column name is kept per
-- kind of import, so the next file with the same layout is matched already.
-- Column names and Tendline column codes only: no cell of the file is kept
-- (D-73).
CREATE TABLE app.import_matches (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  kind       text NOT NULL CHECK (kind IN ('clients', 'contacts', 'staff', 'authorizations', 'customers')),
  -- { "<the file's column name>": "<Tendline column>" or null for "Do not import" }, checked by the API.
  matches    jsonb NOT NULL CHECK (jsonb_typeof(matches) = 'object'),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid,
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, kind),
  FOREIGN KEY (tenant_id, updated_by) REFERENCES app.staff (tenant_id, id)
);
CALL platform.make_tenant_owned('app.import_matches', 'SELECT, INSERT, UPDATE');
CREATE POLICY portal_closed ON app.import_matches AS RESTRICTIVE
  USING (NOT app.is_portal()) WITH CHECK (NOT app.is_portal());
