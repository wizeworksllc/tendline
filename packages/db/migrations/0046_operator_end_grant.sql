-- TEN-10, D-32: the operator who holds support access, or any platform admin,
-- can end it early. The decide policy only let the deciding operator write the
-- row, so ending a grant someone else approved was refused. The
-- operator_request_kept trigger already keeps the decision fixed once made, so
-- an update to a decided row can only set ended_at.
DROP POLICY operator_decide ON platform.operator_requests;
CREATE POLICY operator_decide ON platform.operator_requests FOR UPDATE TO tendline_rw
  USING (platform.acting_operator() IS NOT NULL)
  WITH CHECK (decided_by IS NULL OR decided_by = platform.acting_operator() OR ended_at IS NOT NULL);

-- With that, ended_at must only ever go on a grant that was already approved,
-- so nobody can write a decision and an end in one update.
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
    RETURN NEW;
  END $$;
