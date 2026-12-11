-- 0011 Crisis line (CRISIS-01, CRISIS-02, CRISIS-04)
--
-- The on-call roster is a list of shifts: one person on call at a time, so the
-- crisis line always knows who answers. A shift that has ended is history and
-- stays as it was. A call is logged once and kept as written; only its
-- follow-up is marked done later.

CREATE TABLE app.on_call_shifts (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  staff_id   uuid NOT NULL,
  starts_at  timestamptz NOT NULL,
  ends_at    timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, staff_id) REFERENCES app.staff (tenant_id, id),
  CHECK (ends_at > starts_at),
  CHECK (ends_at - starts_at <= interval '7 days')
);
CREATE INDEX on_call_shifts_time ON app.on_call_shifts (tenant_id, starts_at);
CALL platform.make_tenant_owned('app.on_call_shifts', 'SELECT, INSERT, UPDATE, DELETE');

-- One person on call at a time, and a shift that has ended does not change.
-- The lock makes two roster saves at once take turns, so neither misses the other.
CREATE FUNCTION app.protect_on_call_shift() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
  BEGIN
    IF TG_OP IN ('UPDATE', 'DELETE') AND OLD.ends_at <= now() THEN
      RAISE EXCEPTION 'a shift that has ended stays as it was' USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF TG_OP = 'DELETE' THEN
      RETURN OLD;
    END IF;
    PERFORM pg_advisory_xact_lock(hashtext('on_call:' || NEW.tenant_id::text));
    IF EXISTS (
      SELECT 1 FROM app.on_call_shifts s
       WHERE s.tenant_id = NEW.tenant_id AND s.id <> NEW.id
         AND s.starts_at < NEW.ends_at AND NEW.starts_at < s.ends_at
    ) THEN
      RAISE EXCEPTION 'on-call shifts cannot overlap' USING ERRCODE = 'exclusion_violation';
    END IF;
    RETURN NEW;
  END
  $$;
CREATE TRIGGER on_call_shifts_protect BEFORE INSERT OR UPDATE OR DELETE ON app.on_call_shifts
  FOR EACH ROW EXECUTE FUNCTION app.protect_on_call_shift();

CREATE TABLE app.crisis_calls (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  client_id          uuid NOT NULL,
  -- Who answered. Until sign-in names the user (PLAT-01) staff pick it; it
  -- starts as the person on call when the call came in.
  taken_by           uuid NOT NULL,
  received_at        timestamptz NOT NULL,
  minutes            integer CHECK (minutes BETWEEN 1 AND 600),
  caller             text NOT NULL CHECK (char_length(caller) BETWEEN 1 AND 120),
  situation          text NOT NULL CHECK (char_length(situation) BETWEEN 1 AND 2000),
  actions            text NOT NULL DEFAULT '' CHECK (char_length(actions) <= 2000),
  outcome            text NOT NULL CHECK (outcome IN ('calmed', 'coached', 'returned', 'emergency', 'other')),
  follow_up          text NOT NULL DEFAULT 'none' CHECK (follow_up IN ('none', 'visit', 'task')),
  follow_up_staff_id uuid,
  follow_up_note     text NOT NULL DEFAULT '' CHECK (char_length(follow_up_note) <= 500),
  follow_up_done_at  timestamptz,
  created_at         timestamptz NOT NULL DEFAULT now(),
  created_by         uuid,
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, client_id) REFERENCES app.clients (tenant_id, id),
  FOREIGN KEY (tenant_id, taken_by) REFERENCES app.staff (tenant_id, id),
  FOREIGN KEY (tenant_id, follow_up_staff_id) REFERENCES app.staff (tenant_id, id),
  -- A follow-up always has someone to do it.
  CHECK ((follow_up = 'none') = (follow_up_staff_id IS NULL)),
  CHECK (follow_up <> 'none' OR follow_up_done_at IS NULL)
);
CREATE INDEX crisis_calls_received ON app.crisis_calls (tenant_id, received_at DESC);
CREATE INDEX crisis_calls_client ON app.crisis_calls (tenant_id, client_id);
CALL platform.make_tenant_owned('app.crisis_calls', 'SELECT, INSERT, UPDATE');

-- A logged call stays as it was written. Only its follow-up is marked done.
CREATE FUNCTION app.protect_crisis_call() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
  BEGIN
    IF (NEW.client_id, NEW.taken_by, NEW.received_at, NEW.minutes, NEW.caller, NEW.situation, NEW.actions, NEW.outcome,
        NEW.follow_up, NEW.follow_up_staff_id, NEW.follow_up_note, NEW.created_at, NEW.created_by)
       IS DISTINCT FROM
       (OLD.client_id, OLD.taken_by, OLD.received_at, OLD.minutes, OLD.caller, OLD.situation, OLD.actions, OLD.outcome,
        OLD.follow_up, OLD.follow_up_staff_id, OLD.follow_up_note, OLD.created_at, OLD.created_by) THEN
      RAISE EXCEPTION 'a logged call stays as it was written' USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF OLD.follow_up_done_at IS NOT NULL AND NEW.follow_up_done_at IS DISTINCT FROM OLD.follow_up_done_at THEN
      RAISE EXCEPTION 'a follow-up marked done stays done' USING ERRCODE = 'insufficient_privilege';
    END IF;
    RETURN NEW;
  END
  $$;
CREATE TRIGGER crisis_calls_protect BEFORE UPDATE ON app.crisis_calls
  FOR EACH ROW EXECUTE FUNCTION app.protect_crisis_call();
