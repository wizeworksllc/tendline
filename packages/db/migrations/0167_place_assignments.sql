-- 0167 Who the office assigns to a Regional Center or community partner (VISIT-18, D-91)
--
-- A person is assigned to a Regional Center, a facility or a private-pay
-- customer by the Owner or Operations, never by being on a client's team. The
-- end date closes an assignment and keeps the row, so the record shows who had
-- the place when. It decides which places the consultant app lists; it never
-- widens which clients a person may open (0031).

CREATE TABLE app.place_assignments (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  staff_id           uuid NOT NULL,
  regional_center_id uuid,
  facility_id        uuid,
  customer_id        uuid,
  started_on         date NOT NULL DEFAULT current_date,
  ended_on           date CHECK (ended_on >= started_on),
  created_at         timestamptz NOT NULL DEFAULT now(),
  created_by         uuid,
  ended_by           uuid,
  UNIQUE (tenant_id, id),
  CHECK (num_nonnulls(regional_center_id, facility_id, customer_id) = 1),
  FOREIGN KEY (tenant_id, staff_id) REFERENCES app.staff (tenant_id, id),
  FOREIGN KEY (tenant_id, regional_center_id) REFERENCES app.regional_centers (tenant_id, id),
  FOREIGN KEY (tenant_id, facility_id) REFERENCES app.facilities (tenant_id, id),
  FOREIGN KEY (tenant_id, customer_id) REFERENCES app.customers (tenant_id, id),
  FOREIGN KEY (tenant_id, created_by) REFERENCES app.staff (tenant_id, id),
  FOREIGN KEY (tenant_id, ended_by) REFERENCES app.staff (tenant_id, id)
);
-- One current assignment per person and place.
CREATE UNIQUE INDEX place_assignments_current ON app.place_assignments
  (tenant_id, staff_id, coalesce(regional_center_id, facility_id, customer_id)) WHERE ended_on IS NULL;
CREATE INDEX place_assignments_place ON app.place_assignments
  (tenant_id, coalesce(regional_center_id, facility_id, customer_id)) WHERE ended_on IS NULL;
CALL platform.make_tenant_owned('app.place_assignments', 'SELECT, INSERT, UPDATE');

CREATE POLICY portal_closed ON app.place_assignments AS RESTRICTIVE
  USING (NOT app.is_portal()) WITH CHECK (NOT app.is_portal());
