-- 0140 Tasks (TASK-01 to TASK-04, CRISIS-04)
--
-- A task is one thing one person has to do by a day: a title, notes, a due
-- day (a plain date, D-26), the person it is assigned to and, if it is about
-- one, a client. A task can repeat daily, weekly or monthly: finishing it
-- makes the next one, which points back at it, so finishing twice makes one.
-- An overdue task tells the assignee's supervisor once (escalated_at).
--
-- A crisis call with a follow-up task (CRISIS-04) has a task here, made when
-- the call is logged. Its title is the screens' words, not stored. Done on
-- either side is done on both: the API does it at once, and the worker
-- catches any it could not see.
--
-- Who sees a task: Owner and Operations see every one ("All tasks"); anyone
-- else sees the tasks assigned to them or made by them, and the follow-up of
-- a crisis call they can see. A client's name on a task shows only to those
-- who see the client (the clients table's own policy).

CREATE FUNCTION app.sees_all_tasks() RETURNS boolean
  LANGUAGE sql STABLE
  AS $$
    SELECT string_to_array(coalesce(current_setting('app.roles', true), ''), ',') && ARRAY['owner', 'operations']
  $$;
GRANT EXECUTE ON FUNCTION app.sees_all_tasks() TO tendline_rw;

CREATE TABLE app.tasks (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id      uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  title          text NOT NULL DEFAULT '' CHECK (char_length(title) <= 200),
  notes          text NOT NULL DEFAULT '' CHECK (char_length(notes) <= 2000),
  due_on         date NOT NULL,
  assignee_id    uuid NOT NULL,
  client_id      uuid,
  repeat         text NOT NULL DEFAULT 'none' CHECK (repeat IN ('none', 'daily', 'weekly', 'monthly')),
  -- The task this one follows in a repeating series.
  previous_id    uuid,
  crisis_call_id uuid,
  done_at        timestamptz,
  done_by        uuid,
  done_note      text NOT NULL DEFAULT '' CHECK (char_length(done_note) <= 500),
  escalated_at   timestamptz,
  created_at     timestamptz NOT NULL DEFAULT now(),
  created_by     uuid,
  updated_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, previous_id),
  UNIQUE (tenant_id, crisis_call_id),
  FOREIGN KEY (tenant_id, assignee_id) REFERENCES app.staff (tenant_id, id),
  FOREIGN KEY (tenant_id, client_id) REFERENCES app.clients (tenant_id, id),
  FOREIGN KEY (tenant_id, previous_id) REFERENCES app.tasks (tenant_id, id),
  FOREIGN KEY (tenant_id, crisis_call_id) REFERENCES app.crisis_calls (tenant_id, id),
  FOREIGN KEY (tenant_id, done_by) REFERENCES app.staff (tenant_id, id),
  FOREIGN KEY (tenant_id, created_by) REFERENCES app.staff (tenant_id, id),
  -- A task someone writes has a title; a crisis follow-up's title is the screens' words.
  CHECK (crisis_call_id IS NOT NULL OR char_length(btrim(title)) >= 1),
  -- A crisis follow-up does not repeat.
  CHECK (crisis_call_id IS NULL OR repeat = 'none'),
  CHECK ((done_at IS NULL) = (done_by IS NULL) OR crisis_call_id IS NOT NULL)
);
CREATE INDEX tasks_assignee_open ON app.tasks (tenant_id, assignee_id, due_on) WHERE done_at IS NULL;
CREATE INDEX tasks_due ON app.tasks (tenant_id, due_on);
CREATE INDEX tasks_client ON app.tasks (tenant_id, client_id) WHERE client_id IS NOT NULL;
CALL platform.make_tenant_owned('app.tasks', 'SELECT, INSERT, UPDATE, DELETE');

CREATE POLICY own_rows ON app.tasks AS RESTRICTIVE
  USING (
    app.current_staff_id() IS NULL
    OR app.sees_all_tasks()
    OR assignee_id = app.current_staff_id()
    OR created_by = app.current_staff_id()
    OR (crisis_call_id IS NOT NULL AND EXISTS (SELECT 1 FROM app.crisis_calls k WHERE k.id = crisis_call_id)))
  WITH CHECK (true);

-- Done stays done, and what a crisis follow-up is about stays as the call logged it.
CREATE FUNCTION app.protect_task() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
  BEGIN
    IF TG_OP = 'DELETE' THEN
      IF OLD.done_at IS NOT NULL OR OLD.crisis_call_id IS NOT NULL THEN
        RAISE EXCEPTION 'a task that is done, or a crisis follow-up, is kept' USING ERRCODE = 'insufficient_privilege';
      END IF;
      RETURN OLD;
    END IF;
    IF OLD.done_at IS NOT NULL
       AND (NEW.done_at, NEW.done_by, NEW.done_note, NEW.title, NEW.notes, NEW.due_on, NEW.assignee_id, NEW.client_id, NEW.repeat)
           IS DISTINCT FROM (OLD.done_at, OLD.done_by, OLD.done_note, OLD.title, OLD.notes, OLD.due_on, OLD.assignee_id, OLD.client_id, OLD.repeat) THEN
      RAISE EXCEPTION 'a task that is done stays as it was' USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF (NEW.crisis_call_id, NEW.previous_id, NEW.created_at, NEW.created_by) IS DISTINCT FROM (OLD.crisis_call_id, OLD.previous_id, OLD.created_at, OLD.created_by)
       OR (OLD.crisis_call_id IS NOT NULL AND (NEW.client_id, NEW.repeat) IS DISTINCT FROM (OLD.client_id, OLD.repeat)) THEN
      RAISE EXCEPTION 'who made a task, and the crisis call it follows, stay as they were' USING ERRCODE = 'insufficient_privilege';
    END IF;
    NEW.updated_at := now();
    RETURN NEW;
  END
  $$;
CREATE TRIGGER tasks_protect BEFORE UPDATE OR DELETE ON app.tasks
  FOR EACH ROW EXECUTE FUNCTION app.protect_task();

-- CRISIS-04: the follow-up tasks of calls already logged, due the day after the call.
INSERT INTO app.tasks (tenant_id, due_on, assignee_id, client_id, crisis_call_id, notes, done_at, created_at, created_by)
SELECT k.tenant_id, (k.received_at AT TIME ZONE platform.tenant_time_zone(k.tenant_id))::date + 1, k.follow_up_staff_id, k.client_id, k.id,
       k.follow_up_note, k.follow_up_done_at, k.created_at, k.created_by
  FROM app.crisis_calls k
 WHERE k.follow_up = 'task';

-- PLAT-04: a task assigned to someone, and an overdue task, to the assignee's supervisor.
DO $$
DECLARE kinds text[];
BEGIN
  SELECT array_agg(DISTINCT m[1]) INTO kinds
    FROM pg_constraint c, regexp_matches(pg_get_constraintdef(c.oid), '''([a-z_]+)''', 'g') AS m
   WHERE c.conrelid = 'app.notifications'::regclass AND c.conname = 'notifications_kind_check';
  kinds := kinds || ARRAY['task_assigned', 'task_overdue'];
  ALTER TABLE app.notifications DROP CONSTRAINT notifications_kind_check;
  EXECUTE format('ALTER TABLE app.notifications ADD CONSTRAINT notifications_kind_check CHECK (kind IN (%s))',
    (SELECT string_agg(DISTINCT quote_literal(k), ', ') FROM unnest(kinds) k));
END $$;
