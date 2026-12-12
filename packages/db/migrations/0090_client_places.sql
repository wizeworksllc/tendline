-- VISIT-03, APPR-02: places in the community a client goes with their
-- consultant (a school, a park). An approver saves one from a visit that was
-- checked in away from home. A later check-in near a saved place passes the
-- location check. The point is kept like the home address: it is PHI and
-- never leaves the database except in the staff app.
CREATE TABLE app.client_places (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  client_id   uuid NOT NULL,
  name        text NOT NULL CHECK (length(btrim(name)) BETWEEN 2 AND 80),
  lat         numeric(9, 6) NOT NULL CHECK (lat BETWEEN -90 AND 90),
  lng         numeric(9, 6) NOT NULL CHECK (lng BETWEEN -180 AND 180),
  -- The visit it was saved from, kept so the record can say where it came from.
  visit_id    uuid,
  created_by  uuid,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, client_id) REFERENCES app.clients (tenant_id, id),
  FOREIGN KEY (tenant_id, visit_id) REFERENCES app.visits (tenant_id, id),
  FOREIGN KEY (tenant_id, created_by) REFERENCES app.staff (tenant_id, id)
);
CREATE INDEX client_places_client ON app.client_places (tenant_id, client_id);
CALL platform.make_tenant_owned('app.client_places', 'SELECT, INSERT, DELETE');

-- Client scope (0031): a place follows its client.
CREATE POLICY client_scope ON app.client_places AS RESTRICTIVE
  USING (app.client_is_own(client_id)) WITH CHECK (app.client_is_own(client_id));

-- The portal (0035) never sees where a client goes.
CREATE POLICY portal_closed ON app.client_places AS RESTRICTIVE
  USING (NOT app.is_portal()) WITH CHECK (NOT app.is_portal());
