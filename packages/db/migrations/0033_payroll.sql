-- 0033 Payroll export (PAY-01, PAY-02)
--
-- Operations opens a pay period, checks what it holds, and exports it. The
-- export is a plain CSV until T&K's payroll provider and its import format are
-- known (Q-09). Exporting snapshots one line per staff member, day and pay code
-- into pay_export_lines and stamps each visit with the period, so:
--   * an exported period never changes (PAY-02): its lines are insert-only and
--     the period itself can't be edited or deleted once exported;
--   * a visit approved later, even one dated inside an exported period, goes to
--     the next period that is exported (a late correction);
--   * a paid visit's mileage can't be changed.
-- Expenses are carried as a column and stay 0 until expenses are recorded.

CREATE TABLE app.pay_periods (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  starts_on   date NOT NULL,
  ends_on     date NOT NULL,
  status      text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'exported')),
  exported_at timestamptz,
  exported_by uuid,
  created_at  timestamptz NOT NULL DEFAULT now(),
  created_by  uuid,
  CHECK (ends_on >= starts_on AND ends_on - starts_on <= 31),
  CHECK ((status = 'exported') = (exported_at IS NOT NULL)),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, exported_by) REFERENCES app.staff (tenant_id, id),
  FOREIGN KEY (tenant_id, created_by) REFERENCES app.staff (tenant_id, id)
);
CALL platform.make_tenant_owned('app.pay_periods', 'SELECT, INSERT, UPDATE, DELETE');

CREATE TABLE app.pay_export_lines (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id      uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  pay_period_id  uuid NOT NULL,
  staff_id       uuid NOT NULL,
  day            date NOT NULL,
  pay_code       text NOT NULL CHECK (char_length(pay_code) BETWEEN 1 AND 40),
  visits         integer NOT NULL CHECK (visits >= 0),
  hours          numeric(6, 2) NOT NULL CHECK (hours >= 0),
  miles          numeric(7, 1) NOT NULL DEFAULT 0 CHECK (miles >= 0),
  mileage_cents  integer NOT NULL DEFAULT 0 CHECK (mileage_cents >= 0),
  expenses_cents integer NOT NULL DEFAULT 0 CHECK (expenses_cents >= 0),
  -- A visit dated before the period started: approved after its own period was exported.
  late           boolean NOT NULL DEFAULT false,
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, pay_period_id, staff_id, day, pay_code),
  FOREIGN KEY (tenant_id, pay_period_id) REFERENCES app.pay_periods (tenant_id, id),
  FOREIGN KEY (tenant_id, staff_id) REFERENCES app.staff (tenant_id, id)
);
CALL platform.make_tenant_owned('app.pay_export_lines', 'SELECT, INSERT');

ALTER TABLE app.visits ADD COLUMN pay_period_id uuid;
ALTER TABLE app.visits ADD CONSTRAINT visits_pay_period
  FOREIGN KEY (tenant_id, pay_period_id) REFERENCES app.pay_periods (tenant_id, id);

-- Periods never overlap, and an exported one is final.
CREATE FUNCTION app.pay_period_rules() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
  BEGIN
    IF TG_OP IN ('UPDATE', 'DELETE') AND OLD.status = 'exported' THEN
      RAISE EXCEPTION 'an exported pay period is locked' USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF TG_OP = 'DELETE' THEN
      RETURN OLD;
    END IF;
    IF EXISTS (
      SELECT 1 FROM app.pay_periods p
      WHERE p.tenant_id = NEW.tenant_id AND p.id <> NEW.id
        AND daterange(p.starts_on, p.ends_on, '[]') && daterange(NEW.starts_on, NEW.ends_on, '[]')
    ) THEN
      RAISE EXCEPTION 'pay periods can''t overlap' USING ERRCODE = 'exclusion_violation';
    END IF;
    RETURN NEW;
  END;
  $$;
CREATE TRIGGER pay_period_rules BEFORE INSERT OR UPDATE OR DELETE ON app.pay_periods
  FOR EACH ROW EXECUTE FUNCTION app.pay_period_rules();

-- A paid visit keeps the pay period it was paid in.
CREATE FUNCTION app.visit_pay_period_kept() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
  BEGIN
    IF OLD.pay_period_id IS NOT NULL AND NEW.pay_period_id IS DISTINCT FROM OLD.pay_period_id THEN
      RAISE EXCEPTION 'a paid visit stays in its pay period' USING ERRCODE = 'insufficient_privilege';
    END IF;
    RETURN NEW;
  END;
  $$;
CREATE TRIGGER visit_pay_period_kept BEFORE UPDATE OF pay_period_id ON app.visits
  FOR EACH ROW EXECUTE FUNCTION app.visit_pay_period_kept();

-- Mileage on a paid visit is locked with it.
CREATE FUNCTION app.trip_paid_locked() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
  BEGIN
    IF EXISTS (SELECT 1 FROM app.visits v WHERE v.tenant_id = OLD.tenant_id AND v.id = OLD.visit_id AND v.pay_period_id IS NOT NULL) THEN
      RAISE EXCEPTION 'the mileage on a paid visit is locked' USING ERRCODE = 'insufficient_privilege';
    END IF;
    RETURN NEW;
  END;
  $$;
CREATE TRIGGER trip_paid_locked BEFORE UPDATE ON app.trips
  FOR EACH ROW EXECUTE FUNCTION app.trip_paid_locked();
