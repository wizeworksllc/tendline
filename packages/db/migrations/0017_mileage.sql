-- 0017 Mileage settings (EXP-01, EXP-02, EXP-04, PLAT-07)
-- The rate per mile, effective-dated, and the rules the field app uses to work
-- out and check mileage. Miles themselves come with the field app.

CREATE TABLE app.mileage_rates (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id      uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  -- Thousandths of a dollar, so $0.725 is 725.
  rate_mills     integer NOT NULL CHECK (rate_mills > 0 AND rate_mills <= 5000),
  effective_from date NOT NULL,
  created_at     timestamptz NOT NULL DEFAULT now(),
  created_by     uuid,
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, effective_from),
  FOREIGN KEY (tenant_id, created_by) REFERENCES app.staff (tenant_id, id)
);
CALL platform.make_tenant_owned('app.mileage_rates', 'SELECT, INSERT, DELETE');

-- A rate that has started is kept: past visits are paid at the rate on their date.
CREATE TRIGGER mileage_rates_protect
  BEFORE UPDATE OR DELETE ON app.mileage_rates
  FOR EACH ROW EXECUTE FUNCTION app.protect_rate();

ALTER TABLE app.agency_settings
  -- EXP-01: the first trip of the day starts at the person's home address, or
  -- at the first visit (so the first trip has no miles).
  ADD COLUMN mileage_start          text NOT NULL DEFAULT 'home' CHECK (mileage_start IN ('home', 'first_visit')),
  -- The first and last trips of the day take off the person's usual commute.
  ADD COLUMN mileage_deduct_commute boolean NOT NULL DEFAULT true,
  -- EXP-02: an edit that changes the worked-out miles by more than this share flags the visit.
  ADD COLUMN mileage_flag_percent   integer NOT NULL DEFAULT 10 CHECK (mileage_flag_percent BETWEEN 1 AND 100);
