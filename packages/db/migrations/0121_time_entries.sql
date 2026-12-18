-- TIME-01 to TIME-04 (D-70): paid time outside visits. A person logs work that
-- is not a visit or a facility session (program planning, report writing,
-- admin, training, a meeting) with its start and end; a supervisor approves
-- it; approved time is paid in the next pay export under its kind's earning
-- code. Drive time is not logged here: it stays with mileage.
--
-- Kinds are the agency's own list. The first five are Tendline's defaults,
-- named in @tendline/i18n by their code, so they read in each person's
-- language; an agency may rename one (name, name_es) or add its own.

CREATE TABLE app.time_kinds (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  -- A default kind's code (program_planning, report_writing, admin, training, meeting); null for the agency's own.
  code          text CHECK (code ~ '^[a-z_]{1,40}$'),
  name          text CHECK (char_length(name) BETWEEN 1 AND 60),
  name_es       text CHECK (char_length(name_es) BETWEEN 1 AND 60),
  earning_code  text NOT NULL CHECK (earning_code ~ '^[A-Za-z0-9_-]{1,20}$'),
  active        boolean NOT NULL DEFAULT true,
  sort          smallint NOT NULL DEFAULT 0,
  created_at    timestamptz NOT NULL DEFAULT now(),
  -- A kind of the agency's own needs a name; a default one reads its words from i18n until renamed.
  CHECK (code IS NOT NULL OR name IS NOT NULL),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, code)
);
CALL platform.make_tenant_owned('app.time_kinds', 'SELECT, INSERT, UPDATE');

CREATE TABLE app.time_entries (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id      uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  staff_id       uuid NOT NULL,
  kind_id        uuid NOT NULL,
  -- The client the work was for (a report, a plan), when it was for one.
  client_id      uuid,
  starts_at      timestamptz NOT NULL,
  ends_at        timestamptz NOT NULL,
  -- What the time was for, in a few words. Staff-only; never shown to the portal.
  note           text CHECK (char_length(note) <= 500),
  status         text NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'approved', 'sent_back')),
  decided_by     uuid,
  decided_at     timestamptz,
  decision_note  text CHECK (char_length(decision_note) <= 500),
  pay_period_id  uuid,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at > starts_at AND ends_at <= starts_at + interval '16 hours'),
  -- Sent back needs the reason; approved and sent back say who and when.
  CHECK (status <> 'sent_back' OR decision_note IS NOT NULL),
  CHECK ((status = 'submitted') = (decided_by IS NULL AND decided_at IS NULL)),
  CHECK (pay_period_id IS NULL OR status = 'approved'),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, staff_id) REFERENCES app.staff (tenant_id, id),
  FOREIGN KEY (tenant_id, kind_id) REFERENCES app.time_kinds (tenant_id, id),
  FOREIGN KEY (tenant_id, client_id) REFERENCES app.clients (tenant_id, id),
  FOREIGN KEY (tenant_id, decided_by) REFERENCES app.staff (tenant_id, id),
  FOREIGN KEY (tenant_id, pay_period_id) REFERENCES app.pay_periods (tenant_id, id)
);
CREATE INDEX time_entries_staff ON app.time_entries (tenant_id, staff_id, starts_at);
CREATE INDEX time_entries_waiting ON app.time_entries (tenant_id, status) WHERE pay_period_id IS NULL;
CALL platform.make_tenant_owned('app.time_entries', 'SELECT, INSERT, UPDATE, DELETE');

-- Staff time is not the portal's.
CREATE POLICY portal_closed ON app.time_kinds AS RESTRICTIVE USING (NOT app.is_portal()) WITH CHECK (NOT app.is_portal());
CREATE POLICY portal_closed ON app.time_entries AS RESTRICTIVE USING (NOT app.is_portal()) WITH CHECK (NOT app.is_portal());

-- A paid entry stays as it was paid, and is never removed.
CREATE FUNCTION app.time_entry_pay_period_kept() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
  BEGIN
    IF OLD.pay_period_id IS NOT NULL THEN
      IF TG_OP = 'DELETE' OR NEW.pay_period_id IS DISTINCT FROM OLD.pay_period_id
        OR NEW.starts_at IS DISTINCT FROM OLD.starts_at OR NEW.ends_at IS DISTINCT FROM OLD.ends_at
        OR NEW.kind_id IS DISTINCT FROM OLD.kind_id OR NEW.status IS DISTINCT FROM OLD.status THEN
        RAISE EXCEPTION 'a paid time entry stays as it was paid' USING ERRCODE = 'insufficient_privilege';
      END IF;
    END IF;
    IF TG_OP = 'DELETE' THEN
      RETURN OLD;
    END IF;
    RETURN NEW;
  END;
  $$;
CREATE TRIGGER time_entry_pay_period_kept BEFORE UPDATE OR DELETE ON app.time_entries
  FOR EACH ROW EXECUTE FUNCTION app.time_entry_pay_period_kept();

-- TIME-03: a person hears when their time is sent back. Added to the kinds
-- already there, so another change adding its own kinds keeps them.
DO $$
DECLARE kinds text[];
BEGIN
  SELECT array_agg(DISTINCT m[1]) INTO kinds
    FROM pg_constraint c, regexp_matches(pg_get_constraintdef(c.oid), '''([a-z_]+)''', 'g') AS m
   WHERE c.conrelid = 'app.notifications'::regclass AND c.conname = 'notifications_kind_check';
  kinds := kinds || ARRAY['time_sent_back'];
  ALTER TABLE app.notifications DROP CONSTRAINT notifications_kind_check;
  EXECUTE format('ALTER TABLE app.notifications ADD CONSTRAINT notifications_kind_check CHECK (kind IN (%s))',
    (SELECT string_agg(DISTINCT quote_literal(k), ', ') FROM unnest(kinds) k));
END $$;
