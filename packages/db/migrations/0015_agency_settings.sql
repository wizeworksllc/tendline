-- 0015 Agency settings (PLAT-07)
-- One row per agency for the rules its settings pages switch on and off. An
-- agency with no row has every default. Holidays themselves are in
-- app.holidays (0012); this adds how they count.

CREATE TABLE app.agency_settings (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id              uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  -- DASH-04: a holiday is not a working day, so a monthly hour target drops by
  -- its share of the month's working days. Off: the target stays the same.
  holidays_lower_targets boolean NOT NULL DEFAULT true,
  updated_at             timestamptz NOT NULL DEFAULT now(),
  updated_by             uuid,
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id),
  FOREIGN KEY (tenant_id, updated_by) REFERENCES app.staff (tenant_id, id)
);
CALL platform.make_tenant_owned('app.agency_settings', 'SELECT, INSERT, UPDATE');
