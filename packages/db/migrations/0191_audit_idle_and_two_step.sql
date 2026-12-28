-- 0191 Idle sign-outs and two-step sign-in are in the audit logs (PLAT-01, PLAT-03, TEN-06, TEN-10; D-166)
--
-- A session knows which app it was made on, so the API can also end the ones
-- nobody came back to; the consultant app's lock on the phone and are left
-- alone. idle_at marks one ended for being idle, so it is logged once.

ALTER TABLE auth.session ADD COLUMN app text CHECK (app IN ('staff', 'field', 'portal', 'console'));
ALTER TABLE auth.session ADD COLUMN idle_at timestamptz;
ALTER TABLE platform.support_sessions ADD COLUMN idle_at timestamptz;

-- Support sessions that went the idle limit without use, each given out once to be logged.
-- One session by its hash, or every one when the hash is null.
CREATE FUNCTION platform.end_idle_support_sessions(p_idle_minutes integer, p_session_hash text)
  RETURNS TABLE (tenant_id uuid, request_id uuid, operator_id uuid, operator_name text, access text)
  LANGUAGE sql VOLATILE SECURITY DEFINER
  SET search_path = pg_catalog, platform
  AS $$
    UPDATE platform.support_sessions s SET idle_at = now()
      FROM platform.operator_requests r JOIN platform.operators o ON o.id = r.requested_by
      WHERE r.id = s.request_id AND s.left_at IS NULL AND s.idle_at IS NULL
        AND r.ended_at IS NULL AND r.ends_at > now()
        AND s.last_seen_at < now() - make_interval(mins => p_idle_minutes)
        AND (p_session_hash IS NULL OR s.token_hash = p_session_hash)
      RETURNING r.tenant_id, r.id, o.id, o.name, r.access
  $$;
REVOKE ALL ON FUNCTION platform.end_idle_support_sessions(integer, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION platform.end_idle_support_sessions(integer, text) TO tendline_rw;

-- Added to the actions there are, whichever migration ran before this one.
DO $$
DECLARE kinds text[];
BEGIN
  SELECT array_agg(m[1]) INTO kinds
    FROM pg_constraint c, regexp_matches(pg_get_constraintdef(c.oid), '''([a-z_]+)''', 'g') m
   WHERE c.conrelid = 'platform.operator_events'::regclass AND c.conname = 'operator_events_action_check';
  kinds := kinds || ARRAY['two_step_changed', 'password_set'];
  ALTER TABLE platform.operator_events DROP CONSTRAINT operator_events_action_check;
  EXECUTE format('ALTER TABLE platform.operator_events ADD CONSTRAINT operator_events_action_check CHECK (action IN (%s))',
    (SELECT string_agg(DISTINCT quote_literal(k), ', ') FROM unnest(kinds) k));
END $$;
