-- 0048 Support access opens the agency's screens (TEN-10, D-32)
--
-- An approved, running break-glass grant lets the operator who asked for it
-- open the agency's staff app. The console makes a one-time ticket (valid for
-- one minute); the agency's address trades it for a support session. Both are
-- stored as SHA-256 hashes only. Every request under a support session checks
-- that the grant still runs, so ending the grant ends every session at once.

CREATE TABLE platform.support_tickets (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES platform.operator_requests (id),
  token_hash text NOT NULL UNIQUE CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz NOT NULL,
  used_at    timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE platform.support_sessions (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES platform.operator_requests (id),
  token_hash text NOT NULL UNIQUE CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  left_at    timestamptz
);

-- Only the operator who holds a running grant can make a ticket for it. Nobody
-- reads the tickets or sessions directly: the two functions below do.
ALTER TABLE platform.support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform.support_sessions ENABLE ROW LEVEL SECURITY;
GRANT INSERT ON platform.support_tickets TO tendline_rw;
CREATE POLICY holder_makes_ticket ON platform.support_tickets FOR INSERT TO tendline_rw
  WITH CHECK (EXISTS (
    SELECT 1 FROM platform.operator_requests r
    WHERE r.id = request_id AND r.requested_by = platform.acting_operator()
      AND r.kind = 'break_glass' AND r.decision = 'approved' AND r.ended_at IS NULL AND r.ends_at > now()));

-- A running grant on this agency, with the operator who holds it.
CREATE FUNCTION platform.running_grant(p_request uuid, p_tenant uuid)
  RETURNS TABLE (request_id uuid, operator_id uuid, operator_name text, access text, ends_at timestamptz)
  LANGUAGE sql STABLE SECURITY DEFINER
  SET search_path = pg_catalog, platform
  AS $$
    SELECT r.id, o.id, o.name, r.access, r.ends_at
    FROM platform.operator_requests r
    JOIN platform.operators o ON o.id = r.requested_by
    JOIN platform.tenants t ON t.id = r.tenant_id
    WHERE r.id = p_request AND r.tenant_id = p_tenant
      AND r.kind = 'break_glass' AND r.decision = 'approved' AND r.ended_at IS NULL AND r.ends_at > now()
      AND o.active AND t.status IN ('onboarding', 'active')
  $$;
REVOKE ALL ON FUNCTION platform.running_grant(uuid, uuid) FROM PUBLIC;

-- Trades a one-time ticket for a support session on this agency. The ticket
-- works once, for a minute, on the agency it was made for, while the grant runs.
CREATE FUNCTION platform.open_support_session(p_ticket_hash text, p_session_hash text, p_tenant uuid)
  RETURNS TABLE (request_id uuid, operator_id uuid, operator_name text, access text, ends_at timestamptz)
  LANGUAGE plpgsql VOLATILE SECURITY DEFINER
  SET search_path = pg_catalog, platform
  AS $$
  DECLARE
    v_request uuid;
  BEGIN
    UPDATE platform.support_tickets k SET used_at = now()
      WHERE k.token_hash = p_ticket_hash AND k.used_at IS NULL AND k.expires_at > now()
      RETURNING k.request_id INTO v_request;
    IF v_request IS NULL OR NOT EXISTS (SELECT 1 FROM platform.running_grant(v_request, p_tenant)) THEN
      RETURN;
    END IF;
    INSERT INTO platform.support_sessions (request_id, token_hash) VALUES (v_request, p_session_hash);
    RETURN QUERY SELECT * FROM platform.running_grant(v_request, p_tenant);
  END $$;
REVOKE ALL ON FUNCTION platform.open_support_session(text, text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION platform.open_support_session(text, text, uuid) TO tendline_rw;

-- The support session behind a cookie on this agency, while its grant runs.
CREATE FUNCTION platform.support_session(p_session_hash text, p_tenant uuid)
  RETURNS TABLE (request_id uuid, operator_id uuid, operator_name text, access text, ends_at timestamptz)
  LANGUAGE sql STABLE SECURITY DEFINER
  SET search_path = pg_catalog, platform
  AS $$
    SELECT g.* FROM platform.support_sessions s
    CROSS JOIN LATERAL platform.running_grant(s.request_id, p_tenant) g
    WHERE s.token_hash = p_session_hash AND s.left_at IS NULL
  $$;
REVOKE ALL ON FUNCTION platform.support_session(text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION platform.support_session(text, uuid) TO tendline_rw;

-- Leaving: the session ends; the grant runs on until it ends or runs out.
CREATE FUNCTION platform.leave_support_session(p_session_hash text)
  RETURNS void
  LANGUAGE sql VOLATILE SECURITY DEFINER
  SET search_path = pg_catalog, platform
  AS $$ UPDATE platform.support_sessions SET left_at = now() WHERE token_hash = p_session_hash AND left_at IS NULL $$;
REVOKE ALL ON FUNCTION platform.leave_support_session(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION platform.leave_support_session(text) TO tendline_rw;
