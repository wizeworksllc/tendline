-- 0061 What is happening on a crisis call (CRISIS-02)
--
-- The consultant ticks one or more kinds (elopement, aggression toward others,
-- self-injury, property destruction, something else) beside the free-text
-- situation, so reports can count calls by kind. Calls logged before this keep
-- an empty list. The values are CRISIS_CONCERNS in @tendline/contracts.
ALTER TABLE app.crisis_calls
  ADD COLUMN concerns text[] NOT NULL DEFAULT '{}'
    CHECK (concerns <@ ARRAY['elopement', 'harm_others', 'self_harm', 'property', 'other']::text[]);

-- A logged call stays as it was written, its kinds too. Only its follow-up is marked done.
CREATE OR REPLACE FUNCTION app.protect_crisis_call() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
  BEGIN
    IF (NEW.client_id, NEW.taken_by, NEW.received_at, NEW.minutes, NEW.caller, NEW.concerns, NEW.situation, NEW.actions, NEW.outcome,
        NEW.follow_up, NEW.follow_up_staff_id, NEW.follow_up_note, NEW.created_at, NEW.created_by)
       IS DISTINCT FROM
       (OLD.client_id, OLD.taken_by, OLD.received_at, OLD.minutes, OLD.caller, OLD.concerns, OLD.situation, OLD.actions, OLD.outcome,
        OLD.follow_up, OLD.follow_up_staff_id, OLD.follow_up_note, OLD.created_at, OLD.created_by) THEN
      RAISE EXCEPTION 'a logged call stays as it was written' USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF OLD.follow_up_done_at IS NOT NULL AND NEW.follow_up_done_at IS DISTINCT FROM OLD.follow_up_done_at THEN
      RAISE EXCEPTION 'a follow-up marked done stays done' USING ERRCODE = 'insufficient_privilege';
    END IF;
    RETURN NEW;
  END
  $$;
