-- 0179 Agencies build their own training courses (LMS-05 to LMS-09, D-117)
--
-- Until now a course came from a folder (load-course). Now the office makes and
-- changes courses on screens. What is being written is one draft per course
-- (course_drafts); learners never see it. Publishing copies the draft into
-- course_lessons, so every learner page, report and policy reads what it always did.
--
-- Files (videos, PDFs, pictures, captions) are rows of course_files. A video is
-- sent in parts and turned by the worker into an MP4 that plays everywhere.
-- A lesson may also be a written page (kind 'page'): words and pictures, no file.

ALTER TABLE app.courses
  ADD COLUMN created_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN created_by uuid,
  -- Null until the course is first published. Only a published course can be given to anyone.
  ADD COLUMN published_at timestamptz,
  ADD COLUMN published_by uuid,
  -- Set on a course Tendline makes and keeps up to date (0180): the agency cannot change it.
  ADD COLUMN platform_course_id uuid,
  ADD COLUMN platform_version integer,
  ADD FOREIGN KEY (tenant_id, created_by) REFERENCES app.staff (tenant_id, id),
  ADD FOREIGN KEY (tenant_id, published_by) REFERENCES app.staff (tenant_id, id),
  ADD CONSTRAINT courses_platform_pair CHECK ((platform_course_id IS NULL) = (platform_version IS NULL)),
  ADD CONSTRAINT courses_platform_once UNIQUE (tenant_id, platform_course_id);
-- Every course there is today came from a folder, ready to give.
UPDATE app.courses SET published_at = loaded_at, created_at = loaded_at;

ALTER TABLE app.course_lessons
  ALTER COLUMN file_key DROP NOT NULL,
  ALTER COLUMN content_type DROP NOT NULL,
  ALTER COLUMN size_bytes DROP NOT NULL,
  -- A written page: {"en": [blocks], "es": [blocks]}, the blocks of news and library items (0058).
  ADD COLUMN body jsonb CHECK (jsonb_typeof(body -> 'en') = 'array'),
  -- Where each language's captions are: {"en": "<key>"}. A new captions file has a new key, so the live one never changes under a reader.
  ADD COLUMN caption_keys jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(caption_keys) = 'object'),
  -- Where each picture of a written page is: {"<media id>": "<key>"}.
  ADD COLUMN media_keys jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(media_keys) = 'object'),
  DROP CONSTRAINT course_lessons_kind_check,
  DROP CONSTRAINT course_lessons_check,
  DROP CONSTRAINT course_lessons_check1,
  ADD CONSTRAINT course_lessons_kind_check CHECK (kind IN ('video', 'document', 'page')),
  -- The agency's own folder (a copied course shares its files with the first), or a file of a Tendline course (0180).
  ADD CONSTRAINT course_lessons_file_key_check CHECK (
    file_key LIKE 'tenants/' || tenant_id || '/courses/%'
    OR file_key ~ '^platform/courses/[0-9a-f-]{36}/files/[0-9a-f-]{36}$'),
  ADD CONSTRAINT course_lessons_content_check CHECK (CASE kind
    WHEN 'page' THEN file_key IS NULL AND content_type IS NULL AND size_bytes IS NULL AND body IS NOT NULL
    ELSE file_key IS NOT NULL AND size_bytes IS NOT NULL AND body IS NULL AND content_type IS NOT NULL
      AND (kind = 'video') = (content_type LIKE 'video/%') END);
UPDATE app.course_lessons SET caption_keys = (
  SELECT coalesce(jsonb_object_agg(l, file_key || '.' || l || '.vtt'), '{}') FROM unnest(captions) l
) WHERE captions <> '{}';

CREATE TABLE app.course_drafts (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  course_id   uuid NOT NULL,
  -- CourseDoc (packages/contracts/src/courses.ts): the names, and the lessons in order.
  doc         jsonb NOT NULL CHECK (jsonb_typeof(doc -> 'lessons') = 'array'),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  updated_by  uuid,
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, course_id),
  FOREIGN KEY (tenant_id, course_id) REFERENCES app.courses (tenant_id, id),
  FOREIGN KEY (tenant_id, updated_by) REFERENCES app.staff (tenant_id, id)
);
CALL platform.make_tenant_owned('app.course_drafts', 'SELECT, INSERT, UPDATE, DELETE');

CREATE TABLE app.course_files (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  course_id    uuid NOT NULL,
  kind         text NOT NULL CHECK (kind IN ('video', 'document', 'image', 'captions')),
  -- uploading: parts are arriving. waiting: all here. processing: the worker is making the copy that plays.
  state        text NOT NULL CHECK (state IN ('uploading', 'waiting', 'processing', 'ready', 'failed')),
  -- Why it failed, as a code the screens have words for.
  error        text CHECK (error IN ('not_a_video', 'too_long', 'stopped', 'broken')),
  content_type text,
  size_bytes   bigint NOT NULL CHECK (size_bytes >= 0),
  seconds      integer CHECK (seconds >= 0),
  width        integer CHECK (width > 0),
  height       integer CHECK (height > 0),
  -- IDs only in the key. The parts of an upload sit beside it as <blob_key>.parts/<n>.
  -- A copied course has its own rows for the same stored files, so a key may be in more than one row.
  blob_key     text NOT NULL,
  parts        integer CHECK (parts BETWEEN 1 AND 1000),
  received     integer[] NOT NULL DEFAULT '{}',
  -- The lesson's file before this one: back in its place when the upload is cancelled.
  replaces     uuid,
  -- "No client is in this video, or we have their written consent": when it was ticked. created_by ticked it.
  consent_at   timestamptz,
  claimed_at   timestamptz,
  attempts     integer NOT NULL DEFAULT 0,
  created_at   timestamptz NOT NULL DEFAULT now(),
  created_by   uuid,
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, course_id) REFERENCES app.courses (tenant_id, id),
  FOREIGN KEY (tenant_id, created_by) REFERENCES app.staff (tenant_id, id),
  CHECK (blob_key LIKE 'tenants/' || tenant_id || '/courses/%'),
  CHECK (state <> 'ready' OR content_type IS NOT NULL),
  CHECK ((error IS NOT NULL) = (state = 'failed'))
);
CREATE INDEX course_files_course ON app.course_files (tenant_id, course_id);
CREATE INDEX course_files_key ON app.course_files (tenant_id, blob_key);
CREATE INDEX course_files_work ON app.course_files (tenant_id, created_at) WHERE state IN ('uploading', 'waiting', 'processing');
CALL platform.make_tenant_owned('app.course_files', 'SELECT, INSERT, UPDATE, DELETE');

-- What is being written, and the files behind it, are the office's: never the portal's.
CREATE POLICY portal_closed ON app.course_drafts AS RESTRICTIVE
  USING (NOT app.is_portal()) WITH CHECK (NOT app.is_portal());
CREATE POLICY portal_closed ON app.course_files AS RESTRICTIVE
  USING (NOT app.is_portal()) WITH CHECK (NOT app.is_portal());

-- The files of the lessons there are today. A lesson's file has the lesson's ID.
INSERT INTO app.course_files (id, tenant_id, course_id, kind, state, content_type, size_bytes, seconds, blob_key)
SELECT id, tenant_id, course_id, kind, 'ready', content_type, size_bytes, CASE WHEN kind = 'video' THEN minutes * 60 END, file_key FROM app.course_lessons;
INSERT INTO app.course_files (tenant_id, course_id, kind, state, content_type, size_bytes, blob_key)
SELECT l.tenant_id, l.course_id, 'captions', 'ready', 'text/vtt', 0, k.value FROM app.course_lessons l, jsonb_each_text(l.caption_keys) k;

-- LMS-05: an agency may let its BCBAs build courses. Owner and Operations always may.
ALTER TABLE app.agency_settings ADD COLUMN training_bcba_build boolean NOT NULL DEFAULT false;

-- LMS-10: a course given by itself (a Tendline course for this role) shows as a notice in the person's own app.
ALTER TABLE app.notifications DROP CONSTRAINT notifications_kind_check;
ALTER TABLE app.notifications ADD CONSTRAINT notifications_kind_check CHECK (kind IN (
  'authorization_ending', 'authorization_units_low', 'credential_expiring',
  'referral_due_soon', 'referral_overdue', 'visit_sent_back', 'card_inactive_scan',
  'card_far_scans', 'records_due', 'content_reminder', 'content_published',
  'card_reprint_needed', 'task_assigned', 'task_overdue', 'task_moved',
  'report_due', 'report_late', 'question_asked', 'question_answered', 'time_sent_back',
  'incident_reported', 'incident_reviewed', 'time_off_approved', 'time_off_declined',
  'message_received', 'course_given'));
