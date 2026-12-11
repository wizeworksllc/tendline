-- 0037 Training for staff (LMS-02)
--
-- A course can now be given to a staff member as well as to a client's
-- contact. A staff assignment has no client: it names the staff member
-- instead. The office (anyone whose client scope is not limited) sees every
-- staff assignment; a staff member with a limited scope sees only their own,
-- and takes the course in the staff app.
ALTER TABLE app.course_enrollments
  ALTER COLUMN client_id DROP NOT NULL,
  ALTER COLUMN contact_id DROP NOT NULL,
  ADD COLUMN staff_id uuid,
  ADD FOREIGN KEY (tenant_id, staff_id) REFERENCES app.staff (tenant_id, id),
  -- A contact, with their client, or a staff member: never both, never neither.
  ADD CONSTRAINT course_enrollments_one_person CHECK (
    (contact_id IS NOT NULL AND client_id IS NOT NULL AND staff_id IS NULL)
    OR (contact_id IS NULL AND client_id IS NULL AND staff_id IS NOT NULL)
  );

-- One open assignment of a course per staff member.
CREATE UNIQUE INDEX course_enrollments_open_staff ON app.course_enrollments (tenant_id, course_id, staff_id) WHERE ended_at IS NULL AND staff_id IS NOT NULL;

-- Client scope (0036) with a staff assignment: the office, or the person it is for.
DROP POLICY client_scope ON app.course_enrollments;
CREATE POLICY client_scope ON app.course_enrollments AS RESTRICTIVE
  USING (CASE WHEN client_id IS NULL
    THEN coalesce(current_setting('app.scope', true), '') <> 'limited' OR staff_id = app.current_staff_id()
    ELSE app.client_is_own(client_id) END)
  WITH CHECK (CASE WHEN client_id IS NULL
    THEN coalesce(current_setting('app.scope', true), '') <> 'limited' OR staff_id = app.current_staff_id()
    ELSE app.client_is_own(client_id) END);

-- A portal session never sees a staff assignment: portal_own (0036) already
-- needs a contact of theirs, and a staff assignment has none.

-- Who an assignment is for never changes.
CREATE FUNCTION app.course_enrollment_person_fixed() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
  BEGIN
    IF (NEW.course_id, NEW.client_id, NEW.contact_id, NEW.staff_id) IS DISTINCT FROM (OLD.course_id, OLD.client_id, OLD.contact_id, OLD.staff_id) THEN
      RAISE EXCEPTION 'An assignment keeps its course and its person';
    END IF;
    RETURN NEW;
  END
  $$;
CREATE TRIGGER course_enrollment_person_fixed BEFORE UPDATE ON app.course_enrollments
  FOR EACH ROW EXECUTE FUNCTION app.course_enrollment_person_fixed();
