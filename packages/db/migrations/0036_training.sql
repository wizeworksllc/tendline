-- 0036 Training courses (PORTAL-04, LMS-01, LMS-02, LMS-04)
--
-- A course is the agency's own content: lessons, each a video or a PDF, with
-- captions and a few questions. It is loaded from a folder (load-course), not
-- typed into a screen, so its words are stored in English and, where the
-- agency has them, Spanish: {"en": "...", "es": "..."}.
--
-- Staff assign a course to a client's contact who has the family portal. The
-- person opens lessons in order; each one done is a row, and the last one
-- marks the assignment finished.

CREATE TABLE app.courses (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  -- The folder's name, so loading it again updates this course.
  key         text NOT NULL CHECK (key ~ '^[a-z0-9][a-z0-9-]{0,62}$'),
  title       jsonb NOT NULL CHECK (jsonb_typeof(title -> 'en') = 'string'),
  summary     jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(summary) = 'object'),
  loaded_at   timestamptz NOT NULL DEFAULT now(),
  archived_at timestamptz,
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, key)
);
CALL platform.make_tenant_owned('app.courses', 'SELECT, INSERT, UPDATE');

CREATE TABLE app.course_lessons (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  course_id    uuid NOT NULL,
  key          text NOT NULL CHECK (key ~ '^[a-z0-9][a-z0-9-]{0,62}$'),
  position     integer NOT NULL CHECK (position BETWEEN 1 AND 100),
  kind         text NOT NULL CHECK (kind IN ('video', 'document')),
  title        jsonb NOT NULL CHECK (jsonb_typeof(title -> 'en') = 'string'),
  summary      jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(summary) = 'object'),
  minutes      integer CHECK (minutes BETWEEN 1 AND 240),
  -- The video or PDF. IDs only in the key; captions sit beside it as <file_key>.<lang>.vtt.
  file_key     text NOT NULL,
  content_type text NOT NULL CHECK (content_type IN ('video/mp4', 'video/webm', 'application/pdf')),
  size_bytes   bigint NOT NULL CHECK (size_bytes > 0),
  captions     text[] NOT NULL DEFAULT '{}' CHECK (captions <@ ARRAY['en', 'es']),
  -- [{"question": {...}, "choices": [{...}, ...], "answer": 0}]
  quiz         jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(quiz) = 'array' AND jsonb_array_length(quiz) <= 10),
  archived_at  timestamptz,
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, course_id, key),
  FOREIGN KEY (tenant_id, course_id) REFERENCES app.courses (tenant_id, id),
  CHECK (file_key = 'tenants/' || tenant_id || '/courses/' || course_id || '/lessons/' || id),
  CHECK ((kind = 'video') = (content_type LIKE 'video/%')),
  CHECK (kind = 'video' OR captions = '{}')
);
CALL platform.make_tenant_owned('app.course_lessons', 'SELECT, INSERT, UPDATE');

-- The contact's client, carried on the assignment so client scope can read it.
ALTER TABLE app.client_contacts ADD CONSTRAINT client_contacts_tenant_id_id_client_id_key UNIQUE (tenant_id, id, client_id);

CREATE TABLE app.course_enrollments (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  course_id    uuid NOT NULL,
  client_id    uuid NOT NULL,
  contact_id   uuid NOT NULL,
  assigned_by  uuid,
  assigned_at  timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  ended_at     timestamptz,
  ended_by     uuid,
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, course_id) REFERENCES app.courses (tenant_id, id),
  FOREIGN KEY (tenant_id, contact_id, client_id) REFERENCES app.client_contacts (tenant_id, id, client_id),
  FOREIGN KEY (tenant_id, assigned_by) REFERENCES app.staff (tenant_id, id),
  FOREIGN KEY (tenant_id, ended_by) REFERENCES app.staff (tenant_id, id),
  CHECK (completed_at IS NULL OR completed_at >= assigned_at),
  -- Who ended it is empty only when the system did.
  CHECK (ended_by IS NULL OR ended_at IS NOT NULL)
);
-- One open assignment of a course per person.
CREATE UNIQUE INDEX course_enrollments_open ON app.course_enrollments (tenant_id, course_id, contact_id) WHERE ended_at IS NULL;
CALL platform.make_tenant_owned('app.course_enrollments', 'SELECT, INSERT, UPDATE');

CREATE TABLE app.lesson_completions (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  enrollment_id uuid NOT NULL,
  lesson_id     uuid NOT NULL,
  completed_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, enrollment_id, lesson_id),
  FOREIGN KEY (tenant_id, enrollment_id) REFERENCES app.course_enrollments (tenant_id, id),
  FOREIGN KEY (tenant_id, lesson_id) REFERENCES app.course_lessons (tenant_id, id)
);
-- A lesson done stays done.
CALL platform.make_tenant_owned('app.lesson_completions', 'SELECT, INSERT');

-- Client scope (0031): an assignment follows its client, a lesson done follows its assignment.
CREATE POLICY client_scope ON app.course_enrollments AS RESTRICTIVE
  USING (app.client_is_own(client_id)) WITH CHECK (app.client_is_own(client_id));
CREATE POLICY client_scope ON app.lesson_completions AS RESTRICTIVE
  USING (EXISTS (SELECT 1 FROM app.course_enrollments e WHERE e.id = enrollment_id))
  WITH CHECK (EXISTS (SELECT 1 FROM app.course_enrollments e WHERE e.id = enrollment_id));

-- The portal (0035): a person sees the courses assigned to them and their
-- lessons, never changes them, and records their own progress only.
CREATE POLICY portal_assigned ON app.courses AS RESTRICTIVE
  USING (NOT app.is_portal() OR EXISTS (SELECT 1 FROM app.course_enrollments e WHERE e.course_id = courses.id AND e.ended_at IS NULL))
  WITH CHECK (NOT app.is_portal());
CREATE POLICY portal_assigned ON app.course_lessons AS RESTRICTIVE
  USING (NOT app.is_portal() OR EXISTS (SELECT 1 FROM app.courses c WHERE c.id = course_lessons.course_id))
  WITH CHECK (NOT app.is_portal());
CREATE POLICY portal_own ON app.course_enrollments AS RESTRICTIVE
  USING (NOT app.is_portal() OR contact_id IN (SELECT k.id FROM app.client_contacts k))
  WITH CHECK (NOT app.is_portal() OR contact_id IN (SELECT k.id FROM app.client_contacts k));
CREATE POLICY portal_closed_insert ON app.course_enrollments AS RESTRICTIVE FOR INSERT WITH CHECK (NOT app.is_portal());

-- From the portal, an assignment changes only when the last lesson is done.
CREATE FUNCTION app.course_enrollment_portal_rules() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
  BEGIN
    IF app.is_portal() AND (
      (NEW.course_id, NEW.client_id, NEW.contact_id, NEW.assigned_by, NEW.assigned_at, NEW.ended_at, NEW.ended_by)
        IS DISTINCT FROM (OLD.course_id, OLD.client_id, OLD.contact_id, OLD.assigned_by, OLD.assigned_at, OLD.ended_at, OLD.ended_by)
      OR OLD.completed_at IS NOT NULL
      OR OLD.ended_at IS NOT NULL
    ) THEN
      RAISE EXCEPTION 'A portal session only marks an open course finished';
    END IF;
    RETURN NEW;
  END
  $$;
CREATE TRIGGER course_enrollment_portal_rules BEFORE UPDATE ON app.course_enrollments
  FOR EACH ROW EXECUTE FUNCTION app.course_enrollment_portal_rules();
