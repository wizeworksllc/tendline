-- 0170 Undo a task just marked done, and tell its maker about a new day (TASK-01, TASK-02, D-98)
--
-- A task is marked done with one tap, so a wrong tap needs a way back. For
-- 10 minutes (TASK_UNDO_MINUTES) a done task may be opened again; after that
-- it stays done, as before. Nothing else about it may change in the same step.
-- A crisis call's follow-up opens again with its task, in the same 10 minutes.
--
-- 'task_moved' tells the person who gave a task that someone else changed the
-- day it is due.

CREATE OR REPLACE FUNCTION app.protect_task() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
  BEGIN
    IF TG_OP = 'DELETE' THEN
      IF OLD.done_at IS NOT NULL OR OLD.crisis_call_id IS NOT NULL THEN
        RAISE EXCEPTION 'a task that is done, or a crisis follow-up, is kept' USING ERRCODE = 'insufficient_privilege';
      END IF;
      RETURN OLD;
    END IF;
    IF OLD.done_at IS NOT NULL THEN
      IF (NEW.title, NEW.notes, NEW.due_on, NEW.assignee_id, NEW.client_id, NEW.repeat)
         IS DISTINCT FROM (OLD.title, OLD.notes, OLD.due_on, OLD.assignee_id, OLD.client_id, OLD.repeat) THEN
        RAISE EXCEPTION 'a task that is done stays as it was' USING ERRCODE = 'insufficient_privilege';
      END IF;
      IF (NEW.done_at, NEW.done_by, NEW.done_note) IS DISTINCT FROM (OLD.done_at, OLD.done_by, OLD.done_note)
         AND NOT (NEW.done_at IS NULL AND NEW.done_by IS NULL AND NEW.done_note = '' AND OLD.done_at > now() - interval '10 minutes') THEN
        RAISE EXCEPTION 'a task that is done stays as it was' USING ERRCODE = 'insufficient_privilege';
      END IF;
    END IF;
    IF (NEW.crisis_call_id, NEW.incident_id, NEW.previous_id, NEW.created_at, NEW.created_by) IS DISTINCT FROM (OLD.crisis_call_id, OLD.incident_id, OLD.previous_id, OLD.created_at, OLD.created_by)
       OR (OLD.crisis_call_id IS NOT NULL AND (NEW.client_id, NEW.repeat) IS DISTINCT FROM (OLD.client_id, OLD.repeat)) THEN
      RAISE EXCEPTION 'who made a task, and the crisis call or incident it follows, stay as they were' USING ERRCODE = 'insufficient_privilege';
    END IF;
    NEW.updated_at := now();
    RETURN NEW;
  END
  $$;

CREATE OR REPLACE FUNCTION app.protect_crisis_call() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
  BEGIN
    IF (NEW.client_id, NEW.taken_by, NEW.received_at, NEW.minutes, NEW.caller, NEW.caller_language, NEW.concerns, NEW.steps_used,
        NEW.emergency_called_at, NEW.situation, NEW.actions, NEW.outcome,
        NEW.follow_up, NEW.follow_up_staff_id, NEW.follow_up_note, NEW.created_at, NEW.created_by)
       IS DISTINCT FROM
       (OLD.client_id, OLD.taken_by, OLD.received_at, OLD.minutes, OLD.caller, OLD.caller_language, OLD.concerns, OLD.steps_used,
        OLD.emergency_called_at, OLD.situation, OLD.actions, OLD.outcome,
        OLD.follow_up, OLD.follow_up_staff_id, OLD.follow_up_note, OLD.created_at, OLD.created_by) THEN
      RAISE EXCEPTION 'a logged call stays as it was written' USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF OLD.follow_up_done_at IS NOT NULL AND NEW.follow_up_done_at IS DISTINCT FROM OLD.follow_up_done_at
       AND NOT (NEW.follow_up_done_at IS NULL AND OLD.follow_up = 'task' AND OLD.follow_up_done_at > now() - interval '10 minutes') THEN
      RAISE EXCEPTION 'a follow-up marked done stays done' USING ERRCODE = 'insufficient_privilege';
    END IF;
    RETURN NEW;
  END
  $$;

DO $$
DECLARE kinds text[];
BEGIN
  SELECT array_agg(DISTINCT m[1]) INTO kinds
    FROM pg_constraint c, regexp_matches(pg_get_constraintdef(c.oid), '''([a-z_]+)''', 'g') AS m
   WHERE c.conrelid = 'app.notifications'::regclass AND c.conname = 'notifications_kind_check';
  kinds := kinds || ARRAY['task_moved'];
  ALTER TABLE app.notifications DROP CONSTRAINT notifications_kind_check;
  EXECUTE format('ALTER TABLE app.notifications ADD CONSTRAINT notifications_kind_check CHECK (kind IN (%s))',
    (SELECT string_agg(DISTINCT quote_literal(k), ', ') FROM unnest(kinds) k));
END $$;
