-- PORTAL-04: a facility's shift roster. The house manager (0083) enters who
-- works when; the portal home shows who is on shift now. A shift names one of
-- the worker's facility contact rows. The portal session reads only its own
-- contact rows, so the API reads and writes these in the agency's scope, for
-- the facilities of the residents this house manager manages only.
CREATE TABLE app.facility_shifts (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id           uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  facility_id         uuid NOT NULL,
  contact_id          uuid NOT NULL,
  starts_at           timestamptz NOT NULL,
  ends_at             timestamptz NOT NULL,
  created_by_contact  uuid NOT NULL,
  created_at          timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at > starts_at AND ends_at - starts_at <= interval '24 hours'),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, facility_id) REFERENCES app.facilities (tenant_id, id),
  FOREIGN KEY (tenant_id, contact_id) REFERENCES app.client_contacts (tenant_id, id),
  FOREIGN KEY (tenant_id, created_by_contact) REFERENCES app.client_contacts (tenant_id, id)
);
CREATE INDEX facility_shifts_facility ON app.facility_shifts (tenant_id, facility_id, starts_at);
CALL platform.make_tenant_owned('app.facility_shifts', 'SELECT, INSERT, DELETE');

-- Closed to a portal session (0035): the API checks the house manager first.
CREATE POLICY portal_closed ON app.facility_shifts AS RESTRICTIVE
  USING (NOT app.is_portal()) WITH CHECK (NOT app.is_portal());
