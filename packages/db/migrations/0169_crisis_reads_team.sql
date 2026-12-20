-- 0169 Who is on the team, for the person on call (CRISIS-04, D-97)
--
-- "Send a consultant" offers the individual's own team first. Crisis staff on
-- call see every crisis client (0031), but not who is on their team, so for
-- someone else's individual the list had no team in it. They now read it, for
-- the same clients and only while on call. Changing a team stays as it was.

DROP POLICY client_scope ON app.client_team;
CREATE POLICY client_scope ON app.client_team AS RESTRICTIVE FOR SELECT
  USING (app.client_in_scope(client_id));
CREATE POLICY client_scope_insert ON app.client_team AS RESTRICTIVE FOR INSERT
  WITH CHECK (app.client_is_own(client_id));
CREATE POLICY client_scope_update ON app.client_team AS RESTRICTIVE FOR UPDATE
  USING (app.client_is_own(client_id)) WITH CHECK (app.client_is_own(client_id));
CREATE POLICY client_scope_delete ON app.client_team AS RESTRICTIVE FOR DELETE
  USING (app.client_is_own(client_id));
