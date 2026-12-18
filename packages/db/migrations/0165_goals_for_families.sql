-- 0165 Goals for families in the portal (GOAL-06, D-87, which updates D-72)
--
-- A family member who speaks for a client reads that client's active and met
-- goals in the portal, with each visit's value. The BCBA can keep one goal
-- from the family: shown_to_family, on by default. Row-level security decides
-- what a portal session reads, not the API alone: only a goal shown to the
-- family, never a paused one, and only for a client this person is a family
-- contact of. A facility contact reads none (D-67). Goal changes and goal data
-- follow the goals the session can read. The portal writes none of the three.

ALTER TABLE app.goals ADD COLUMN shown_to_family boolean NOT NULL DEFAULT true;

-- 0131 closed all three to the portal; reading opens, writing stays closed.
DROP POLICY portal_closed ON app.goals;
DROP POLICY portal_closed ON app.goal_changes;
DROP POLICY portal_closed ON app.visit_goal_data;

-- The reader's own contact row for the client, as family (client_contacts lets a portal session read only its own rows, 0035).
CREATE POLICY portal_family ON app.goals AS RESTRICTIVE FOR SELECT
  USING (NOT app.is_portal() OR (
    shown_to_family
    AND status IN ('active', 'met')
    AND EXISTS (
      SELECT 1 FROM app.client_contacts k
      WHERE k.client_id = goals.client_id
        AND k.user_id = app.current_portal_user()
        AND k.relationship <> 'facility'
        AND k.archived_at IS NULL
        AND k.portal_invited_at IS NOT NULL
    )
  ));
CREATE POLICY portal_family ON app.goal_changes AS RESTRICTIVE FOR SELECT
  USING (NOT app.is_portal() OR EXISTS (SELECT 1 FROM app.goals g WHERE g.id = goal_id));
CREATE POLICY portal_family ON app.visit_goal_data AS RESTRICTIVE FOR SELECT
  USING (NOT app.is_portal() OR EXISTS (SELECT 1 FROM app.goals g WHERE g.id = goal_id));

CREATE POLICY portal_closed_insert ON app.goals AS RESTRICTIVE FOR INSERT WITH CHECK (NOT app.is_portal());
CREATE POLICY portal_closed_update ON app.goals AS RESTRICTIVE FOR UPDATE USING (NOT app.is_portal());
CREATE POLICY portal_closed_insert ON app.goal_changes AS RESTRICTIVE FOR INSERT WITH CHECK (NOT app.is_portal());
CREATE POLICY portal_closed_insert ON app.visit_goal_data AS RESTRICTIVE FOR INSERT WITH CHECK (NOT app.is_portal());
CREATE POLICY portal_closed_update ON app.visit_goal_data AS RESTRICTIVE FOR UPDATE USING (NOT app.is_portal());
CREATE POLICY portal_closed_delete ON app.visit_goal_data AS RESTRICTIVE FOR DELETE USING (NOT app.is_portal());
