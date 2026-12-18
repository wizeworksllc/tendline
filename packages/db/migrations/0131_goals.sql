-- 0131 Goals and goal data (GOAL-01 to GOAL-05, D-72)
--
-- A client's BCBA writes goals: what is measured and how (a count, a rate an
-- hour, minutes, or percent of trials correct), for which service, the target
-- and how many visits in a row at the target count as met. Every change is a
-- row in goal_changes, so a chart can mark it. During a visit the consultant
-- takes data for each active goal of the visit's service; one row per visit
-- and goal holds the raw numbers, and the value is worked out on read
-- (GOAL-03), so a later fix to how it is worked out changes no stored data.
-- All three tables are client data: they follow the client's scope (0031)
-- and are closed to the portal (0035).

CREATE TABLE app.goals (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  client_id   uuid NOT NULL,
  name        text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 200),
  measure     text NOT NULL CHECK (char_length(measure) BETWEEN 1 AND 300),
  method      text NOT NULL CHECK (method IN ('count', 'rate', 'duration', 'trials')),
  service     text NOT NULL CHECK (service IN ('crisis', 'fbs', 'consulting', 'training')),
  target      numeric(5, 1) NOT NULL CHECK (target >= 0),
  direction   text NOT NULL CHECK (direction IN ('at_least', 'at_most')),
  met_after   integer NOT NULL DEFAULT 3 CHECK (met_after BETWEEN 1 AND 20),
  status      text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'met')),
  created_at  timestamptz NOT NULL DEFAULT now(),
  created_by  uuid,
  updated_at  timestamptz NOT NULL DEFAULT now(),
  updated_by  uuid,
  -- A percent is at most 100.
  CHECK (method <> 'trials' OR target <= 100),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, client_id) REFERENCES app.clients (tenant_id, id),
  FOREIGN KEY (tenant_id, created_by) REFERENCES app.staff (tenant_id, id),
  FOREIGN KEY (tenant_id, updated_by) REFERENCES app.staff (tenant_id, id)
);
CREATE INDEX goals_client ON app.goals (tenant_id, client_id);
CALL platform.make_tenant_owned('app.goals', 'SELECT, INSERT, UPDATE');

-- What changed on a goal and when; never changed or removed.
CREATE TABLE app.goal_changes (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  goal_id    uuid NOT NULL,
  at         timestamptz NOT NULL DEFAULT now(),
  kind       text NOT NULL CHECK (kind IN ('added', 'target', 'edited', 'paused', 'resumed', 'met')),
  -- The target from then on, for a new goal or a new target.
  target     numeric(5, 1),
  by_id      uuid,
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, goal_id) REFERENCES app.goals (tenant_id, id),
  FOREIGN KEY (tenant_id, by_id) REFERENCES app.staff (tenant_id, id)
);
CREATE INDEX goal_changes_goal ON app.goal_changes (tenant_id, goal_id, at);
CALL platform.make_tenant_owned('app.goal_changes', 'SELECT, INSERT');

-- One row per visit and goal: the raw numbers taken.
CREATE TABLE app.visit_goal_data (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  visit_id    uuid NOT NULL,
  goal_id     uuid NOT NULL,
  count       integer NOT NULL DEFAULT 0 CHECK (count BETWEEN 0 AND 999),
  seconds     integer NOT NULL DEFAULT 0 CHECK (seconds BETWEEN 0 AND 86400),
  correct     integer NOT NULL DEFAULT 0 CHECK (correct BETWEEN 0 AND 999),
  incorrect   integer NOT NULL DEFAULT 0 CHECK (incorrect BETWEEN 0 AND 999),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  updated_by  uuid,
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, visit_id, goal_id),
  FOREIGN KEY (tenant_id, visit_id) REFERENCES app.visits (tenant_id, id),
  FOREIGN KEY (tenant_id, goal_id) REFERENCES app.goals (tenant_id, id),
  FOREIGN KEY (tenant_id, updated_by) REFERENCES app.staff (tenant_id, id)
);
CREATE INDEX visit_goal_data_goal ON app.visit_goal_data (tenant_id, goal_id);
CALL platform.make_tenant_owned('app.visit_goal_data', 'SELECT, INSERT, UPDATE, DELETE');

-- A goal's data is only ever taken in a visit with the goal's own client.
CREATE FUNCTION app.visit_goal_same_client() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM app.visits v JOIN app.goals g ON g.client_id = v.client_id AND g.tenant_id = v.tenant_id
    WHERE v.tenant_id = NEW.tenant_id AND v.id = NEW.visit_id AND g.id = NEW.goal_id
  ) THEN
    RAISE EXCEPTION 'goal data must be for a goal of the visit''s client';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER visit_goal_same_client BEFORE INSERT OR UPDATE OF visit_id, goal_id ON app.visit_goal_data
  FOR EACH ROW EXECUTE FUNCTION app.visit_goal_same_client();

-- Client scope (0031): a goal follows its client; its changes and data follow the goal and the visit.
CREATE POLICY client_scope ON app.goals AS RESTRICTIVE
  USING (app.client_is_own(client_id)) WITH CHECK (app.client_is_own(client_id));
CREATE POLICY client_scope ON app.goal_changes AS RESTRICTIVE
  USING (EXISTS (SELECT 1 FROM app.goals g WHERE g.id = goal_id)) WITH CHECK (EXISTS (SELECT 1 FROM app.goals g WHERE g.id = goal_id));
CREATE POLICY client_scope ON app.visit_goal_data AS RESTRICTIVE
  USING (EXISTS (SELECT 1 FROM app.visits v WHERE v.id = visit_id)) WITH CHECK (EXISTS (SELECT 1 FROM app.visits v WHERE v.id = visit_id));

-- D-72: charts are staff-only; the portal reads none of it (0035).
CREATE POLICY portal_closed ON app.goals AS RESTRICTIVE USING (NOT app.is_portal()) WITH CHECK (NOT app.is_portal());
CREATE POLICY portal_closed ON app.goal_changes AS RESTRICTIVE USING (NOT app.is_portal()) WITH CHECK (NOT app.is_portal());
CREATE POLICY portal_closed ON app.visit_goal_data AS RESTRICTIVE USING (NOT app.is_portal()) WITH CHECK (NOT app.is_portal());
