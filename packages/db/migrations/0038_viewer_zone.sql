-- 0038 Times on the reader's own clock (D-26)
--
-- A moment is stored in UTC. It is shown on the clock of the device that
-- reads it, and a time someone types is read on that same clock. The agency
-- zone (0005) stays the session TimeZone, so current_date is still the
-- agency's day for the things that need one: a visit's service date, the
-- billing month and the hour targets.
--
-- withTenant puts the reader's zone in app.viewer_zone through
-- app.set_viewer_zone, which drops a name Postgres does not know. With no
-- zone (a job, an email, a request with no device) a reader's time is the
-- agency's time.

CREATE FUNCTION app.set_viewer_zone(p_zone text)
  RETURNS void
  LANGUAGE plpgsql
  AS $$
BEGIN
  PERFORM now() AT TIME ZONE p_zone;
  PERFORM set_config('app.viewer_zone', p_zone, true);
EXCEPTION WHEN invalid_parameter_value THEN
  PERFORM set_config('app.viewer_zone', '', true);
END $$;

CREATE FUNCTION app.viewer_zone()
  RETURNS text
  LANGUAGE sql STABLE
  AS $$ SELECT coalesce(nullif(current_setting('app.viewer_zone', true), ''), current_setting('TimeZone')) $$;

-- The reader's calendar day. Only for what the reader sees: never for billing.
CREATE FUNCTION app.viewer_today()
  RETURNS date
  LANGUAGE sql STABLE
  AS $$ SELECT (now() AT TIME ZONE app.viewer_zone())::date $$;

REVOKE ALL ON FUNCTION app.set_viewer_zone(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION app.viewer_zone() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.viewer_today() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.set_viewer_zone(text) TO tendline_rw;
GRANT EXECUTE ON FUNCTION app.viewer_zone() TO tendline_rw;
GRANT EXECUTE ON FUNCTION app.viewer_today() TO tendline_rw;
