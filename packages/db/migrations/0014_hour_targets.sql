-- 0014 Hour targets (DASH-04)
-- How many hours a month a consultant or BCBA is expected to deliver. A target
-- holds from its first month until a newer one starts, so past months keep the
-- target they had. A region's target is the sum of its people's targets.

CREATE TABLE app.hour_targets (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  staff_id    uuid NOT NULL,
  -- The first month the target holds, as its first day.
  starts_on   date NOT NULL CHECK (extract(day FROM starts_on) = 1),
  -- Hours a month. 0 stops a target.
  hours       numeric(5, 1) NOT NULL CHECK (hours >= 0 AND hours <= 300),
  created_at  timestamptz NOT NULL DEFAULT now(),
  created_by  uuid,
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, staff_id, starts_on),
  FOREIGN KEY (tenant_id, staff_id) REFERENCES app.staff (tenant_id, id),
  FOREIGN KEY (tenant_id, created_by) REFERENCES app.staff (tenant_id, id)
);
-- UPDATE lets a target set again for the same month replace the first one.
CALL platform.make_tenant_owned('app.hour_targets', 'SELECT, INSERT, UPDATE');
