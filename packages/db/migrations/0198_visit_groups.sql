-- 0198 Several individuals at one location (VISIT-38, D-180)
-- A consultant spends a day at a community partner's place and sees many
-- individuals there, one after another. Each is an ordinary visit with its own
-- service log; group_id ties the visits booked together, so the day can be
-- changed as a whole, its drive counts once, and one check-in at the place
-- covers the visits after it.
CREATE TABLE app.visit_groups (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  staff_id    uuid NOT NULL,
  facility_id uuid NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  created_by  uuid,
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, staff_id) REFERENCES app.staff (tenant_id, id),
  FOREIGN KEY (tenant_id, facility_id) REFERENCES app.facilities (tenant_id, id),
  FOREIGN KEY (tenant_id, created_by) REFERENCES app.staff (tenant_id, id)
);
CALL platform.make_tenant_owned('app.visit_groups', 'SELECT, INSERT, UPDATE');
-- A portal session never reads it (0035): it is the office's.
CREATE POLICY portal_closed ON app.visit_groups AS RESTRICTIVE USING (NOT app.is_portal()) WITH CHECK (NOT app.is_portal());

ALTER TABLE app.visits ADD COLUMN group_id uuid;
ALTER TABLE app.visits ADD CONSTRAINT visits_group
  FOREIGN KEY (tenant_id, group_id) REFERENCES app.visit_groups (tenant_id, id);
CREATE INDEX visits_group ON app.visits (tenant_id, group_id, scheduled_start) WHERE group_id IS NOT NULL;
