-- 0065 A family sees who works with their client (PORTAL-02)
--
-- The portal's home lists "Your team": the client's BCBA supervisor
-- (clients.bcba_id, already readable) and the people on the client's team now
-- (0025). 0035 closed client_team to a portal session; this opens it for
-- reading only, and only the current rows. client_scope (0031) still limits it
-- to the person's own clients. The note staff type about each person stays
-- staff-only: the API never sends it.

DROP POLICY portal_closed ON app.client_team;

CREATE POLICY portal_current ON app.client_team AS RESTRICTIVE
  USING (NOT app.is_portal() OR ended_on IS NULL)
  WITH CHECK (NOT app.is_portal());
