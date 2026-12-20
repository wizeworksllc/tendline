-- CRISIS-02: when 911 was called on a crisis call, as the person on call marked
-- it while the call ran. Null when nobody marked it: the outcome can still say
-- that 911 was called.
ALTER TABLE app.crisis_calls ADD COLUMN emergency_called_at timestamptz;

-- A logged call stays as it was written: the language, the steps tried and the
-- 911 time too. Only its follow-up is marked done.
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
    IF OLD.follow_up_done_at IS NOT NULL AND NEW.follow_up_done_at IS DISTINCT FROM OLD.follow_up_done_at THEN
      RAISE EXCEPTION 'a follow-up marked done stays done' USING ERRCODE = 'insufficient_privilege';
    END IF;
    RETURN NEW;
  END
  $$;
