-- 0145 Incidents and corrective actions (QA-01 to QA-04, D-76)
--
-- An incident is something that happened that the agency must look at: when
-- and where, a kind from the agency's own list, the client if there was one,
-- the staff who were there, what happened, any injuries, and what was done.
-- Any staff member reports one. Owner, Operations and the reporter's
-- supervisor read it and mark it reviewed, with a note. Once reviewed, what
-- was reported stays as it was.
--
-- The kinds are the agency's list: eight defaults whose words are the
-- screens' (code set, no name), and any the agency adds (a name in English,
-- and in Spanish if it has one). A kind in use is hidden, never removed.
--
-- A corrective action is a task (migration 0140) that points at its incident:
-- what, who, a due day, done with a note. It shows on the person's tasks, and
-- an overdue one tells their supervisor like any task.
--
-- Who sees an incident: Owner and Operations; the person who reported it and
-- their supervisor; and, when it names a client, those who see that client
-- as their own (their caseload, the 0031 scope). Billing sees only what it
-- reported. A client's name shows only to those who see the client (the
-- clients table's own policy). Those who see an incident see its actions;
-- the person an action is for sees that task, and the incident only if they
-- already could.

CREATE TABLE app.incident_kinds (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  -- A default's code; a kind the agency adds has none and carries its own name.
  code        text CHECK (code IN ('injury', 'restraint', 'police', 'hospital', 'property_damage', 'medication', 'complaint', 'other')),
  name_en     text CHECK (char_length(btrim(name_en)) BETWEEN 1 AND 60),
  name_es     text CHECK (char_length(btrim(name_es)) BETWEEN 1 AND 60),
  active      boolean NOT NULL DEFAULT true,
  position    integer NOT NULL DEFAULT 0,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, code),
  CHECK (code IS NOT NULL OR name_en IS NOT NULL)
);
CALL platform.make_tenant_owned('app.incident_kinds', 'SELECT, INSERT, UPDATE');
-- Only the office (Owner, Operations, or the platform itself) changes the list; the defaults go in on the
-- first read by anyone. The same test as app.is_office() (0151), which runs after this migration.
CREATE FUNCTION app.keeps_incident_kinds() RETURNS boolean
  LANGUAGE sql STABLE
  AS $$
    SELECT coalesce(current_setting('app.portal', true), '') <> 'on'
       AND (coalesce(current_setting('app.roles', true), '') = ''
            OR string_to_array(current_setting('app.roles', true), ',') && ARRAY['owner', 'operations'])
  $$;
GRANT EXECUTE ON FUNCTION app.keeps_incident_kinds() TO tendline_rw;
CREATE POLICY office_changes ON app.incident_kinds AS RESTRICTIVE FOR UPDATE USING (app.keeps_incident_kinds()) WITH CHECK (app.keeps_incident_kinds());
CREATE POLICY office_adds ON app.incident_kinds AS RESTRICTIVE FOR INSERT WITH CHECK (code IS NOT NULL OR app.keeps_incident_kinds());

-- The defaults for agencies already here. A new agency gets them on its first read.
INSERT INTO app.incident_kinds (tenant_id, code, position)
SELECT t.id, k.code, k.n
  FROM platform.tenants t
  CROSS JOIN unnest(ARRAY['injury', 'restraint', 'police', 'hospital', 'property_damage', 'medication', 'complaint', 'other']) WITH ORDINALITY AS k(code, n)
ON CONFLICT DO NOTHING;

-- Owner and Operations review every incident (the same roles as the API's reviewsAll).
CREATE FUNCTION app.reviews_all_incidents() RETURNS boolean
  LANGUAGE sql STABLE
  AS $$
    SELECT string_to_array(coalesce(current_setting('app.roles', true), ''), ',') && ARRAY['owner', 'operations']
  $$;
GRANT EXECUTE ON FUNCTION app.reviews_all_incidents() TO tendline_rw;

CREATE TABLE app.incidents (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  occurred_at   timestamptz NOT NULL,
  place         text NOT NULL CHECK (char_length(btrim(place)) BETWEEN 1 AND 200),
  kind_id       uuid NOT NULL,
  client_id     uuid,
  what_happened text NOT NULL CHECK (char_length(btrim(what_happened)) BETWEEN 1 AND 4000),
  injuries      text NOT NULL DEFAULT '' CHECK (char_length(injuries) <= 2000),
  action_taken  text NOT NULL DEFAULT '' CHECK (char_length(action_taken) <= 2000),
  reported_by   uuid NOT NULL,
  reported_at   timestamptz NOT NULL DEFAULT now(),
  reviewed_at   timestamptz,
  reviewed_by   uuid,
  review_note   text NOT NULL DEFAULT '' CHECK (char_length(review_note) <= 2000),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, kind_id) REFERENCES app.incident_kinds (tenant_id, id),
  FOREIGN KEY (tenant_id, client_id) REFERENCES app.clients (tenant_id, id),
  FOREIGN KEY (tenant_id, reported_by) REFERENCES app.staff (tenant_id, id),
  FOREIGN KEY (tenant_id, reviewed_by) REFERENCES app.staff (tenant_id, id),
  CHECK ((reviewed_at IS NULL) = (reviewed_by IS NULL)),
  -- Nobody reviews their own report.
  CHECK (reviewed_by IS DISTINCT FROM reported_by)
);
CREATE INDEX incidents_occurred ON app.incidents (tenant_id, occurred_at DESC);
CREATE INDEX incidents_waiting ON app.incidents (tenant_id, reported_at) WHERE reviewed_at IS NULL;
CREATE INDEX incidents_client ON app.incidents (tenant_id, client_id) WHERE client_id IS NOT NULL;
CREATE INDEX incidents_reporter ON app.incidents (tenant_id, reported_by);
CALL platform.make_tenant_owned('app.incidents', 'SELECT, INSERT, UPDATE');

CREATE POLICY own_rows ON app.incidents AS RESTRICTIVE
  USING (
    app.current_staff_id() IS NULL
    OR app.reviews_all_incidents()
    OR reported_by = app.current_staff_id()
    OR EXISTS (SELECT 1 FROM app.staff s WHERE s.id = reported_by AND s.supervisor_id = app.current_staff_id())
    OR (client_id IS NOT NULL AND coalesce(current_setting('app.scope', true), '') = 'limited' AND app.client_is_own(client_id)))
  WITH CHECK (app.current_staff_id() IS NULL OR reported_by = app.current_staff_id() OR app.reviews_all_incidents()
    OR EXISTS (SELECT 1 FROM app.staff s WHERE s.id = reported_by AND s.supervisor_id = app.current_staff_id()));

-- Who reported it, and when, stay as they were; once reviewed, so does what was reported.
CREATE FUNCTION app.protect_incident() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
  BEGIN
    IF (NEW.reported_by, NEW.reported_at) IS DISTINCT FROM (OLD.reported_by, OLD.reported_at) THEN
      RAISE EXCEPTION 'who reported an incident, and when, stay as they were' USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF OLD.reviewed_at IS NOT NULL
       AND (NEW.occurred_at, NEW.place, NEW.kind_id, NEW.client_id, NEW.what_happened, NEW.injuries, NEW.action_taken)
           IS DISTINCT FROM (OLD.occurred_at, OLD.place, OLD.kind_id, OLD.client_id, OLD.what_happened, OLD.injuries, OLD.action_taken) THEN
      RAISE EXCEPTION 'a reviewed incident stays as it was reported' USING ERRCODE = 'insufficient_privilege';
    END IF;
    NEW.updated_at := now();
    RETURN NEW;
  END
  $$;
CREATE TRIGGER incidents_protect BEFORE UPDATE ON app.incidents
  FOR EACH ROW EXECUTE FUNCTION app.protect_incident();

-- The staff who were there.
CREATE TABLE app.incident_staff (
  id          uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  incident_id uuid NOT NULL,
  staff_id    uuid NOT NULL,
  PRIMARY KEY (tenant_id, incident_id, staff_id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, incident_id) REFERENCES app.incidents (tenant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (tenant_id, staff_id) REFERENCES app.staff (tenant_id, id)
);
CALL platform.make_tenant_owned('app.incident_staff', 'SELECT, INSERT, DELETE');
CREATE POLICY own_rows ON app.incident_staff AS RESTRICTIVE
  USING (EXISTS (SELECT 1 FROM app.incidents i WHERE i.id = incident_id))
  WITH CHECK (EXISTS (SELECT 1 FROM app.incidents i WHERE i.id = incident_id));

-- Once the incident is reviewed, the staff on it stay as they were. A trigger, not the
-- policy, so moving an agency (which turns triggers off) copies the rows as they are.
CREATE FUNCTION app.protect_incident_staff() RETURNS trigger
  LANGUAGE plpgsql
  AS $f$
  BEGIN
    IF EXISTS (SELECT 1 FROM app.incidents i WHERE i.id = coalesce(NEW.incident_id, OLD.incident_id) AND i.reviewed_at IS NOT NULL) THEN
      RAISE EXCEPTION 'a reviewed incident stays as it was reported' USING ERRCODE = 'insufficient_privilege';
    END IF;
    RETURN coalesce(NEW, OLD);
  END
  $f$;
CREATE TRIGGER incident_staff_protect BEFORE INSERT OR DELETE ON app.incident_staff
  FOR EACH ROW EXECUTE FUNCTION app.protect_incident_staff();

-- QA-03: a corrective action is a task that points at its incident.
ALTER TABLE app.tasks
  ADD COLUMN incident_id uuid,
  ADD FOREIGN KEY (tenant_id, incident_id) REFERENCES app.incidents (tenant_id, id);
CREATE INDEX tasks_incident ON app.tasks (tenant_id, incident_id) WHERE incident_id IS NOT NULL;

DROP POLICY own_rows ON app.tasks;
CREATE POLICY own_rows ON app.tasks AS RESTRICTIVE
  USING (
    app.current_staff_id() IS NULL
    OR app.sees_all_tasks()
    OR assignee_id = app.current_staff_id()
    OR created_by = app.current_staff_id()
    OR (crisis_call_id IS NOT NULL AND EXISTS (SELECT 1 FROM app.crisis_calls k WHERE k.id = crisis_call_id))
    OR (incident_id IS NOT NULL AND EXISTS (SELECT 1 FROM app.incidents i WHERE i.id = incident_id)))
  WITH CHECK (true);

-- The same rules as 0140, and an action stays with its incident.
CREATE OR REPLACE FUNCTION app.protect_task() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
  BEGIN
    IF TG_OP = 'DELETE' THEN
      IF OLD.done_at IS NOT NULL OR OLD.crisis_call_id IS NOT NULL THEN
        RAISE EXCEPTION 'a task that is done, or a crisis follow-up, is kept' USING ERRCODE = 'insufficient_privilege';
      END IF;
      RETURN OLD;
    END IF;
    IF OLD.done_at IS NOT NULL
       AND (NEW.done_at, NEW.done_by, NEW.done_note, NEW.title, NEW.notes, NEW.due_on, NEW.assignee_id, NEW.client_id, NEW.repeat)
           IS DISTINCT FROM (OLD.done_at, OLD.done_by, OLD.done_note, OLD.title, OLD.notes, OLD.due_on, OLD.assignee_id, OLD.client_id, OLD.repeat) THEN
      RAISE EXCEPTION 'a task that is done stays as it was' USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF (NEW.crisis_call_id, NEW.incident_id, NEW.previous_id, NEW.created_at, NEW.created_by) IS DISTINCT FROM (OLD.crisis_call_id, OLD.incident_id, OLD.previous_id, OLD.created_at, OLD.created_by)
       OR (OLD.crisis_call_id IS NOT NULL AND (NEW.client_id, NEW.repeat) IS DISTINCT FROM (OLD.client_id, OLD.repeat)) THEN
      RAISE EXCEPTION 'who made a task, and the crisis call or incident it follows, stay as they were' USING ERRCODE = 'insufficient_privilege';
    END IF;
    NEW.updated_at := now();
    RETURN NEW;
  END
  $$;

ALTER TABLE app.tasks ADD CONSTRAINT tasks_incident_once CHECK (incident_id IS NULL OR (repeat = 'none' AND crisis_call_id IS NULL));

-- PLAT-04: an incident reported, to those who review it; a review, to the reporter.
DO $$
DECLARE kinds text[];
BEGIN
  SELECT array_agg(DISTINCT m[1]) INTO kinds
    FROM pg_constraint c, regexp_matches(pg_get_constraintdef(c.oid), '''([a-z_]+)''', 'g') AS m
   WHERE c.conrelid = 'app.notifications'::regclass AND c.conname = 'notifications_kind_check';
  kinds := kinds || ARRAY['incident_reported', 'incident_reviewed'];
  ALTER TABLE app.notifications DROP CONSTRAINT notifications_kind_check;
  EXECUTE format('ALTER TABLE app.notifications ADD CONSTRAINT notifications_kind_check CHECK (kind IN (%s))',
    (SELECT string_agg(DISTINCT quote_literal(k), ', ') FROM unnest(kinds) k));
END $$;

-- Closed to a portal session (0035): incidents, their kinds and the staff on
-- them, and the tasks and office questions of 0140 and 0141, which left it out.
CREATE POLICY portal_closed ON app.incident_kinds AS RESTRICTIVE
  USING (NOT app.is_portal()) WITH CHECK (NOT app.is_portal());
CREATE POLICY portal_closed ON app.incidents AS RESTRICTIVE
  USING (NOT app.is_portal()) WITH CHECK (NOT app.is_portal());
CREATE POLICY portal_closed ON app.incident_staff AS RESTRICTIVE
  USING (NOT app.is_portal()) WITH CHECK (NOT app.is_portal());
CREATE POLICY portal_closed ON app.tasks AS RESTRICTIVE
  USING (NOT app.is_portal()) WITH CHECK (NOT app.is_portal());
CREATE POLICY portal_closed ON app.office_questions AS RESTRICTIVE
  USING (NOT app.is_portal()) WITH CHECK (NOT app.is_portal());
