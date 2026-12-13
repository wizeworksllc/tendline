-- 0101 Support access signs out after 15 minutes without use (PLAT-01, TEN-10)
--
-- A support session is timed like a staff sign-in on the office app
-- (0100_session_last_seen.sql): the API ends one that has gone the idle limit
-- without use. An idle session is never used again. It stays found, and says
-- it is idle, so every screen asking at once gives the same reason, until the
-- operator's browser leaves it or the grant ends.

ALTER TABLE platform.support_sessions ADD COLUMN last_seen_at timestamptz NOT NULL DEFAULT now();

-- The support session behind a cookie on this agency, while its grant runs,
-- and whether it went p_idle_minutes without use. A session still in use is
-- marked used now, at most every 5 seconds.
CREATE FUNCTION platform.use_support_session(p_session_hash text, p_tenant uuid, p_idle_minutes integer)
  RETURNS TABLE (request_id uuid, operator_id uuid, operator_name text, access text, ends_at timestamptz, idle boolean)
  LANGUAGE plpgsql VOLATILE SECURITY DEFINER
  SET search_path = pg_catalog, platform
  AS $$
  DECLARE
    v_id uuid;
    v_request uuid;
    v_idle boolean;
    v_seen timestamptz;
  BEGIN
    SELECT s.id, s.request_id, s.last_seen_at < now() - make_interval(mins => p_idle_minutes), s.last_seen_at
      INTO v_id, v_request, v_idle, v_seen
      FROM platform.support_sessions s
      WHERE s.token_hash = p_session_hash AND s.left_at IS NULL;
    IF v_id IS NULL OR NOT EXISTS (SELECT 1 FROM platform.running_grant(v_request, p_tenant)) THEN
      RETURN;
    END IF;
    IF NOT v_idle AND v_seen < now() - interval '5 seconds' THEN
      UPDATE platform.support_sessions SET last_seen_at = now() WHERE id = v_id;
    END IF;
    RETURN QUERY SELECT g.request_id, g.operator_id, g.operator_name, g.access, g.ends_at, v_idle
      FROM platform.running_grant(v_request, p_tenant) g;
  END $$;
REVOKE ALL ON FUNCTION platform.use_support_session(text, uuid, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION platform.use_support_session(text, uuid, integer) TO tendline_rw;
