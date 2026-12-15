-- TEN-10, TEN-06 (page review C09): a two-person request that nobody answers
-- no longer waits for ever, and the operator who asked can take it back.
--
-- Two new outcomes beside approved and declined, with no second operator:
--   withdrawn  the asker took it back before anyone answered.
--   expired    nobody answered within 24 hours of the ask.
-- Both are final, like any decision (operator_request_kept). Each is written in
-- the operator audit log: withdrawn by the asker; expired in the asker's name,
-- since it was their request that ran out.
--
-- Running support access still ends on its own by time, read from ends_at. A
-- waiting request ends the same way: the API calls expire_operator_requests()
-- before it reads or changes requests, so the end is written (and logged) the
-- first time anyone looks after the 24 hours.

ALTER TABLE platform.operator_requests DROP CONSTRAINT operator_requests_decision_check;
ALTER TABLE platform.operator_requests ADD CONSTRAINT operator_requests_decision_check
  CHECK (decision IN ('approved', 'declined', 'withdrawn', 'expired'));
-- Approved and declined name the second operator; withdrawn and expired have none.
ALTER TABLE platform.operator_requests ADD CONSTRAINT operator_requests_decider_check
  CHECK (decision IS NULL OR (decision IN ('approved', 'declined')) = (decided_by IS NOT NULL));

-- 0046's rules, plus: only the asker withdraws, a request expires only once its
-- 24 hours are up, and nobody approves or declines it after that.
CREATE OR REPLACE FUNCTION platform.operator_request_kept() RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = pg_catalog, platform
  AS $$
  BEGIN
    IF (NEW.tenant_id, NEW.kind, NEW.reason, NEW.ticket, NEW.access, NEW.hours, NEW.requested_by, NEW.requested_at)
       IS DISTINCT FROM (OLD.tenant_id, OLD.kind, OLD.reason, OLD.ticket, OLD.access, OLD.hours, OLD.requested_by, OLD.requested_at) THEN
      RAISE EXCEPTION 'a request cannot be changed once made';
    END IF;
    IF OLD.decision IS NOT NULL AND (NEW.decision, NEW.decided_by, NEW.decided_at, NEW.ends_at)
       IS DISTINCT FROM (OLD.decision, OLD.decided_by, OLD.decided_at, OLD.ends_at) THEN
      RAISE EXCEPTION 'a decision is final';
    END IF;
    IF OLD.ended_at IS NOT NULL AND NEW.ended_at IS DISTINCT FROM OLD.ended_at THEN
      RAISE EXCEPTION 'an ended grant stays ended';
    END IF;
    IF OLD.ended_at IS NULL AND NEW.ended_at IS NOT NULL AND OLD.decision IS DISTINCT FROM 'approved' THEN
      RAISE EXCEPTION 'only an approved grant can be ended';
    END IF;
    IF OLD.decision IS NULL AND NEW.decision = 'withdrawn' AND platform.acting_operator() IS DISTINCT FROM OLD.requested_by THEN
      RAISE EXCEPTION 'only the operator who asked can withdraw a request';
    END IF;
    IF OLD.decision IS NULL AND NEW.decision = 'expired' AND OLD.requested_at > now() - interval '24 hours' THEN
      RAISE EXCEPTION 'a request expires only after 24 hours';
    END IF;
    IF OLD.decision IS NULL AND NEW.decision IN ('approved', 'declined') AND OLD.requested_at <= now() - interval '24 hours' THEN
      RAISE EXCEPTION 'the request ran out after 24 hours';
    END IF;
    RETURN NEW;
  END $$;

ALTER TABLE platform.operator_events DROP CONSTRAINT operator_events_action_check;
ALTER TABLE platform.operator_events ADD CONSTRAINT operator_events_action_check CHECK (action IN (
  'tenant_created', 'tenant_renamed', 'plan_changed', 'flag_changed', 'went_live',
  'domain_added', 'domain_verified', 'domain_checked', 'domain_steps_sent', 'domain_made_main', 'domain_removed',
  'owner_invited',
  'request_made', 'request_approved', 'request_declined', 'request_withdrawn', 'request_expired', 'access_ended',
  'restore_test_logged', 'walkthrough_answered',
  'usage_downloaded'));

-- Ends every request still waiting 24 hours after it was asked, and logs each
-- in the asker's name. Safe to call at any time and from two places at once:
-- a row already ended is skipped, so it is logged once. Returns how many ended.
CREATE FUNCTION platform.expire_operator_requests() RETURNS int
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = pg_catalog, platform
  AS $$
  DECLARE
    n int;
  BEGIN
    WITH gone AS (
      UPDATE platform.operator_requests r
         SET decision = 'expired', decided_at = r.requested_at + interval '24 hours'
       WHERE r.decision IS NULL AND r.requested_at <= now() - interval '24 hours'
      RETURNING r.id, r.tenant_id, r.kind, r.access, r.hours, r.requested_by
    ), logged AS (
      INSERT INTO platform.operator_events (operator_id, action, tenant_id, detail)
      SELECT g.requested_by, 'request_expired', g.tenant_id,
             jsonb_strip_nulls(jsonb_build_object('requestId', g.id, 'requestKind', g.kind, 'access', g.access, 'hours', g.hours))
        FROM gone g
      RETURNING 1
    )
    SELECT count(*) INTO n FROM logged;
    RETURN n;
  END $$;
REVOKE ALL ON FUNCTION platform.expire_operator_requests() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION platform.expire_operator_requests() TO tendline_rw;
