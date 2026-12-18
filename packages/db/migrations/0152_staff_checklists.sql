-- STAFF-06: the agency's onboarding and offboarding steps, and each staff
-- member's own copy to tick off. A new staff member gets the onboarding steps;
-- a last day (D-59), or being made inactive, starts the offboarding steps. A
-- copy keeps the step's words as they were when it was given, so changing the
-- agency's list later does not change a list someone is part way through.
--
-- A step is ticked by the office or by the person, as the agency says. Owner
-- and Operations see and tick every list; anyone else sees only their own, and
-- ticks only the steps that are theirs to tick (the API holds that part).

CREATE TABLE app.checklist_steps (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  list        text NOT NULL CHECK (list IN ('onboarding', 'offboarding')),
  title       text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 200),
  -- Who ticks it: the office, or the person themselves.
  who         text NOT NULL CHECK (who IN ('office', 'person')),
  position    integer NOT NULL CHECK (position >= 0),
  archived_at timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now(),
  created_by  uuid,
  updated_at  timestamptz NOT NULL DEFAULT now(),
  updated_by  uuid,
  UNIQUE (tenant_id, id)
);
CREATE INDEX checklist_steps_list ON app.checklist_steps (tenant_id, list, position) WHERE archived_at IS NULL;
-- Steps are archived, never deleted: a person's copy names the step it came from.
CALL platform.make_tenant_owned('app.checklist_steps', 'SELECT, INSERT, UPDATE');
CREATE POLICY office_only ON app.checklist_steps AS RESTRICTIVE FOR INSERT WITH CHECK (app.is_office());
CREATE POLICY office_changes ON app.checklist_steps AS RESTRICTIVE FOR UPDATE USING (app.is_office()) WITH CHECK (app.is_office());

CREATE TABLE app.staff_checklist_items (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  staff_id    uuid NOT NULL,
  list        text NOT NULL CHECK (list IN ('onboarding', 'offboarding')),
  step_id     uuid NOT NULL,
  -- The step as it read when the person was given it.
  title       text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 200),
  who         text NOT NULL CHECK (who IN ('office', 'person')),
  position    integer NOT NULL CHECK (position >= 0),
  given_at    timestamptz NOT NULL DEFAULT now(),
  given_by    uuid,
  ticked_at   timestamptz,
  -- Null when ticked under support access.
  ticked_by   uuid,
  UNIQUE (tenant_id, id),
  -- A step is given to a person once.
  UNIQUE (tenant_id, staff_id, step_id),
  CHECK (ticked_by IS NULL OR ticked_at IS NOT NULL),
  FOREIGN KEY (tenant_id, staff_id) REFERENCES app.staff (tenant_id, id),
  FOREIGN KEY (tenant_id, step_id) REFERENCES app.checklist_steps (tenant_id, id),
  FOREIGN KEY (tenant_id, ticked_by) REFERENCES app.staff (tenant_id, id)
);
CREATE INDEX staff_checklist_items_staff ON app.staff_checklist_items (tenant_id, staff_id, list, position);
-- Deleted only when a last day is taken back before any step of it was ticked.
CALL platform.make_tenant_owned('app.staff_checklist_items', 'SELECT, INSERT, UPDATE, DELETE');
CREATE POLICY staff_scope ON app.staff_checklist_items AS RESTRICTIVE
  USING (app.is_office() OR staff_id = app.current_staff_id())
  WITH CHECK (app.is_office() OR staff_id = app.current_staff_id());

-- Only the tick changes once a step is given.
CREATE FUNCTION app.checklist_item_kept() RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = pg_catalog, app
  AS $$
  BEGIN
    IF (NEW.staff_id, NEW.list, NEW.step_id, NEW.title, NEW.who, NEW.position, NEW.given_at, NEW.given_by)
       IS DISTINCT FROM (OLD.staff_id, OLD.list, OLD.step_id, OLD.title, OLD.who, OLD.position, OLD.given_at, OLD.given_by) THEN
      RAISE EXCEPTION 'only the tick of a checklist step can change';
    END IF;
    RETURN NEW;
  END $$;
CREATE TRIGGER checklist_item_kept BEFORE UPDATE ON app.staff_checklist_items
  FOR EACH ROW EXECUTE FUNCTION app.checklist_item_kept();
