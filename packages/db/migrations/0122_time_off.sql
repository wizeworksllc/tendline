-- PTO-01 to PTO-05 (D-74, D-83): time off. A person asks for whole days, or
-- part of one day; their supervisor, Operations or the Owner approves or
-- declines it; approved paid time off is paid in the pay export under its
-- kind's earning code. Tendline keeps requests and decisions, not balances:
-- the payroll system keeps those.
--
-- Days and times are on the agency's clock, like holidays.

CREATE TABLE app.time_off_kinds (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  -- A default kind's code (vacation, sick, personal, unpaid); null for the agency's own.
  code          text CHECK (code ~ '^[a-z_]{1,40}$'),
  name          text CHECK (char_length(name) BETWEEN 1 AND 60),
  name_es       text CHECK (char_length(name_es) BETWEEN 1 AND 60),
  paid          boolean NOT NULL DEFAULT true,
  earning_code  text CHECK (earning_code ~ '^[A-Za-z0-9_-]{1,20}$'),
  active        boolean NOT NULL DEFAULT true,
  sort          smallint NOT NULL DEFAULT 0,
  created_at    timestamptz NOT NULL DEFAULT now(),
  CHECK (code IS NOT NULL OR name IS NOT NULL),
  -- Paid time off goes in the payroll file under its earning code.
  CHECK (NOT paid OR earning_code IS NOT NULL),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, code)
);
CALL platform.make_tenant_owned('app.time_off_kinds', 'SELECT, INSERT, UPDATE');

CREATE TABLE app.time_off (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id      uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  staff_id       uuid NOT NULL,
  kind_id        uuid NOT NULL,
  first_day      date NOT NULL,
  last_day       date NOT NULL,
  -- Part of one day: both times, on the agency's clock. Whole days: neither.
  part_start     time,
  part_end       time,
  -- Staff-only words for the supervisor; never shown on the company calendar.
  note           text CHECK (char_length(note) <= 500),
  status         text NOT NULL DEFAULT 'requested' CHECK (status IN ('requested', 'approved', 'declined', 'withdrawn')),
  decided_by     uuid,
  decided_at     timestamptz,
  decision_note  text CHECK (char_length(decision_note) <= 500),
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  CHECK (last_day >= first_day AND last_day <= first_day + 92),
  CHECK ((part_start IS NULL) = (part_end IS NULL)),
  CHECK (part_start IS NULL OR (first_day = last_day AND part_end > part_start)),
  -- A decline says why; approved and declined say who and when.
  CHECK (status <> 'declined' OR decision_note IS NOT NULL),
  CHECK ((status IN ('approved', 'declined')) = (decided_by IS NOT NULL AND decided_at IS NOT NULL)),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, staff_id) REFERENCES app.staff (tenant_id, id),
  FOREIGN KEY (tenant_id, kind_id) REFERENCES app.time_off_kinds (tenant_id, id),
  FOREIGN KEY (tenant_id, decided_by) REFERENCES app.staff (tenant_id, id)
);
CREATE INDEX time_off_staff ON app.time_off (tenant_id, staff_id, first_day);
CREATE INDEX time_off_days ON app.time_off (tenant_id, first_day, last_day) WHERE status = 'approved';
CALL platform.make_tenant_owned('app.time_off', 'SELECT, INSERT, UPDATE');

-- PTO-05: each paid day of approved time off, written once when a pay period
-- is exported. A request can cross periods, so the days are paid one by one.
CREATE TABLE app.time_off_paid (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id      uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  time_off_id    uuid NOT NULL,
  day            date NOT NULL,
  pay_period_id  uuid NOT NULL,
  hours          numeric(5, 2) NOT NULL CHECK (hours > 0 AND hours <= 24),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, time_off_id, day),
  FOREIGN KEY (tenant_id, time_off_id) REFERENCES app.time_off (tenant_id, id),
  FOREIGN KEY (tenant_id, pay_period_id) REFERENCES app.pay_periods (tenant_id, id)
);
CALL platform.make_tenant_owned('app.time_off_paid', 'SELECT, INSERT');

-- Staff time off is not the portal's.
CREATE POLICY portal_closed ON app.time_off_kinds AS RESTRICTIVE USING (NOT app.is_portal()) WITH CHECK (NOT app.is_portal());
CREATE POLICY portal_closed ON app.time_off AS RESTRICTIVE USING (NOT app.is_portal()) WITH CHECK (NOT app.is_portal());
CREATE POLICY portal_closed ON app.time_off_paid AS RESTRICTIVE USING (NOT app.is_portal()) WITH CHECK (NOT app.is_portal());

-- Time off with a paid day stays as it was paid.
CREATE FUNCTION app.time_off_paid_kept() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
  BEGIN
    IF EXISTS (SELECT 1 FROM app.time_off_paid p WHERE p.time_off_id = OLD.id)
      AND (NEW.status IS DISTINCT FROM OLD.status OR NEW.kind_id IS DISTINCT FROM OLD.kind_id
        OR NEW.first_day IS DISTINCT FROM OLD.first_day OR NEW.last_day IS DISTINCT FROM OLD.last_day
        OR NEW.part_start IS DISTINCT FROM OLD.part_start OR NEW.part_end IS DISTINCT FROM OLD.part_end) THEN
      RAISE EXCEPTION 'time off with a paid day stays as it was paid' USING ERRCODE = 'insufficient_privilege';
    END IF;
    RETURN NEW;
  END;
  $$;
CREATE TRIGGER time_off_paid_kept BEFORE UPDATE ON app.time_off
  FOR EACH ROW EXECUTE FUNCTION app.time_off_paid_kept();

-- PTO-02: the asker hears the decision, and nothing else.
DO $$
DECLARE kinds text[];
BEGIN
  SELECT array_agg(DISTINCT m[1]) INTO kinds
    FROM pg_constraint c, regexp_matches(pg_get_constraintdef(c.oid), '''([a-z_]+)''', 'g') AS m
   WHERE c.conrelid = 'app.notifications'::regclass AND c.conname = 'notifications_kind_check';
  kinds := kinds || ARRAY['time_off_approved', 'time_off_declined'];
  ALTER TABLE app.notifications DROP CONSTRAINT notifications_kind_check;
  EXECUTE format('ALTER TABLE app.notifications ADD CONSTRAINT notifications_kind_check CHECK (kind IN (%s))',
    (SELECT string_agg(DISTINCT quote_literal(k), ', ') FROM unnest(kinds) k));
END $$;
