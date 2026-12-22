-- 0183 Facility hours (VISIT-10, D-127). The weekly stretches a facility is
-- open, on the agency's clock like a person's hours (D-80). A day program
-- closes at night and on weekends; a group home is open all the time and sets
-- none. Booking a visit or a session there outside them asks first. With none
-- set, nothing is checked.

CREATE TABLE app.facility_hours (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  facility_id  uuid NOT NULL,
  weekday      smallint NOT NULL CHECK (weekday BETWEEN 1 AND 7),
  starts       time NOT NULL,
  ends         time NOT NULL,
  CHECK (ends > starts),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, facility_id) REFERENCES app.facilities (tenant_id, id)
);
CREATE INDEX facility_hours_facility ON app.facility_hours (tenant_id, facility_id, weekday);
CALL platform.make_tenant_owned('app.facility_hours', 'SELECT, INSERT, DELETE');

CREATE POLICY portal_closed ON app.facility_hours AS RESTRICTIVE USING (NOT app.is_portal()) WITH CHECK (NOT app.is_portal());
