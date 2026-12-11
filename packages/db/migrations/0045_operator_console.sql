-- 0045 Operator console (TEN-06, TEN-07, TEN-08, TEN-10, TEN-11; D-32)
--
-- Operators are WizeWorks staff. They sign in on the console's own address
-- with a Better Auth account and a second factor, like staff, but they belong
-- to no agency. The API sets app.operator_id in a transaction once it has
-- checked the session (withOperator); the platform tables below open to the
-- app role only while that names an active operator. The tables use ENABLE,
-- not FORCE, row-level security, so the owner's SECURITY DEFINER functions
-- (resolve_tenant and the rest) read them as before.
--
-- Nothing here reads client data. Counts per agency are made by the API in
-- that agency's own scope (withTenant), one agency at a time.

CREATE TABLE platform.operators (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid UNIQUE REFERENCES auth."user" (id),
  name       text NOT NULL CHECK (length(trim(name)) > 0),
  email      text NOT NULL UNIQUE CHECK (email = lower(email)),
  roles      text[] NOT NULL CHECK (cardinality(roles) > 0 AND roles <@ ARRAY['platform_admin', 'platform_support']),
  active     boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- The operator acting in this transaction, or null: the id set by withOperator
-- when it names an active operator.
CREATE FUNCTION platform.acting_operator() RETURNS uuid
  LANGUAGE sql STABLE SECURITY DEFINER
  SET search_path = pg_catalog, platform
  AS $$
    SELECT o.id FROM platform.operators o
    WHERE o.active AND o.id = nullif(current_setting('app.operator_id', true), '')::uuid
  $$;
REVOKE ALL ON FUNCTION platform.acting_operator() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION platform.acting_operator() TO tendline_rw;

-- Sign-in on the console address: the active operator behind a Better Auth user.
CREATE FUNCTION platform.operator_for_user(p_user uuid)
  RETURNS TABLE (id uuid, roles text[])
  LANGUAGE sql STABLE SECURITY DEFINER
  SET search_path = pg_catalog, platform
  AS $$ SELECT o.id, o.roles FROM platform.operators o WHERE o.active AND o.user_id = p_user $$;
REVOKE ALL ON FUNCTION platform.operator_for_user(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION platform.operator_for_user(uuid) TO tendline_rw;

-- Two-person actions (TEN-06, TEN-10): suspending or resuming an agency, and
-- break-glass access. One operator asks; a different one approves or declines.
CREATE TABLE platform.operator_requests (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid NOT NULL REFERENCES platform.tenants (id),
  kind         text NOT NULL CHECK (kind IN ('suspend', 'resume', 'break_glass')),
  reason       text NOT NULL CHECK (length(trim(reason)) >= 10),
  ticket       text,
  -- Break-glass only: what the operator may do, and for how long once approved.
  access       text CHECK (access IN ('read', 'write')),
  hours        int CHECK (hours BETWEEN 1 AND 24),
  requested_by uuid NOT NULL REFERENCES platform.operators (id),
  requested_at timestamptz NOT NULL DEFAULT now(),
  decision     text CHECK (decision IN ('approved', 'declined')),
  decided_by   uuid REFERENCES platform.operators (id),
  decided_at   timestamptz,
  ends_at      timestamptz,
  ended_at     timestamptz,
  CHECK ((kind = 'break_glass') = (access IS NOT NULL AND hours IS NOT NULL)),
  CHECK ((decision IS NULL) = (decided_by IS NULL AND decided_at IS NULL)),
  CHECK (decided_by IS DISTINCT FROM requested_by),
  CHECK (ends_at IS NULL OR (kind = 'break_glass' AND decision = 'approved'))
);
-- One open request of a kind per agency.
CREATE UNIQUE INDEX operator_requests_one_open ON platform.operator_requests (tenant_id, kind) WHERE decision IS NULL;

-- A request's facts never change; only its decision, and the end of a grant.
CREATE FUNCTION platform.operator_request_kept() RETURNS trigger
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
    RETURN NEW;
  END $$;
CREATE TRIGGER operator_request_kept BEFORE UPDATE ON platform.operator_requests
  FOR EACH ROW EXECUTE FUNCTION platform.operator_request_kept();

-- What the app role may touch, and only as an operator.
GRANT SELECT, INSERT, UPDATE ON platform.tenants TO tendline_rw;
GRANT SELECT, INSERT, UPDATE, DELETE ON platform.tenant_domains TO tendline_rw;
GRANT SELECT, INSERT ON platform.tenant_branding TO tendline_rw;
GRANT SELECT ON platform.operators TO tendline_rw;
GRANT SELECT, INSERT, UPDATE ON platform.operator_requests TO tendline_rw;

ALTER TABLE platform.tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform.tenant_domains ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform.tenant_branding ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform.operators ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform.operator_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY operator_only ON platform.tenants TO tendline_rw
  USING (platform.acting_operator() IS NOT NULL) WITH CHECK (platform.acting_operator() IS NOT NULL);
CREATE POLICY operator_only ON platform.tenant_domains TO tendline_rw
  USING (platform.acting_operator() IS NOT NULL) WITH CHECK (platform.acting_operator() IS NOT NULL);
CREATE POLICY operator_only ON platform.tenant_branding TO tendline_rw
  USING (platform.acting_operator() IS NOT NULL) WITH CHECK (platform.acting_operator() IS NOT NULL);
CREATE POLICY operator_only ON platform.operators TO tendline_rw
  USING (platform.acting_operator() IS NOT NULL);
-- A request is made in the acting operator's name, and decided in theirs.
CREATE POLICY operator_read ON platform.operator_requests FOR SELECT TO tendline_rw
  USING (platform.acting_operator() IS NOT NULL);
CREATE POLICY operator_ask ON platform.operator_requests FOR INSERT TO tendline_rw
  WITH CHECK (requested_by = platform.acting_operator() AND decision IS NULL);
CREATE POLICY operator_decide ON platform.operator_requests FOR UPDATE TO tendline_rw
  USING (platform.acting_operator() IS NOT NULL)
  WITH CHECK (decided_by IS NULL OR decided_by = platform.acting_operator());
