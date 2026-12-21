-- 0180 Tendline's own courses, sent to agencies (LMS-10, LMS-11, D-117)
--
-- Tendline's operators build courses in the console with the same screens and
-- send them to every agency or to some. What an agency has is its own copy in
-- app.courses and app.course_lessons (its platform_course_id says which), made
-- and kept up to date by the sync (packages/db/src/platform-courses.ts), so
-- progress, reports, policies and an agency's own database work as for any course.
-- The files are not copied: a lesson's key points at platform/courses/.
--
-- Nothing here is agency data. The console shows counts for each agency, made in
-- that agency's own scope, never a person's name or answers.

CREATE TABLE platform.courses (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- CourseDoc, as in app.course_drafts. Null: nothing is waiting to be published.
  draft         jsonb CHECK (jsonb_typeof(draft -> 'lessons') = 'array'),
  -- What agencies have. Null until the course is first published.
  live          jsonb CHECK (jsonb_typeof(live -> 'lessons') = 'array'),
  version       integer NOT NULL DEFAULT 0 CHECK (version >= 0),
  -- Sent to every agency, new ones too, apart from those course_tenants says no to.
  all_agencies  boolean NOT NULL DEFAULT false,
  -- Staff with one of these roles get it by themselves. Empty: each agency decides.
  staff_roles   text[] NOT NULL DEFAULT '{}'
                CHECK (staff_roles <@ ARRAY['owner', 'operations', 'billing', 'bcba', 'consultant', 'crisis']),
  created_at    timestamptz NOT NULL DEFAULT now(),
  created_by    uuid REFERENCES platform.operators (id),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  updated_by    uuid REFERENCES platform.operators (id),
  published_at  timestamptz,
  published_by  uuid REFERENCES platform.operators (id),
  retired_at    timestamptz,
  CHECK (draft IS NOT NULL OR live IS NOT NULL),
  CHECK ((live IS NULL) = (published_at IS NULL) AND (live IS NULL) = (version = 0))
);

-- An agency chosen by name (sent), or left out of a course every agency gets (not sent).
CREATE TABLE platform.course_tenants (
  course_id  uuid NOT NULL REFERENCES platform.courses (id),
  tenant_id  uuid NOT NULL REFERENCES platform.tenants (id),
  sent       boolean NOT NULL,
  at         timestamptz NOT NULL DEFAULT now(),
  by         uuid REFERENCES platform.operators (id),
  PRIMARY KEY (course_id, tenant_id)
);

CREATE TABLE platform.course_files (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id    uuid NOT NULL REFERENCES platform.courses (id),
  kind         text NOT NULL CHECK (kind IN ('video', 'document', 'image', 'captions')),
  state        text NOT NULL CHECK (state IN ('uploading', 'waiting', 'processing', 'ready', 'failed')),
  error        text CHECK (error IN ('not_a_video', 'too_long', 'stopped', 'broken')),
  content_type text,
  size_bytes   bigint NOT NULL CHECK (size_bytes >= 0),
  seconds      integer CHECK (seconds >= 0),
  width        integer CHECK (width > 0),
  height       integer CHECK (height > 0),
  blob_key     text NOT NULL CHECK (blob_key ~ '^platform/courses/[0-9a-f-]{36}/files/[0-9a-f-]{36}$'),
  parts        integer CHECK (parts BETWEEN 1 AND 1000),
  received     integer[] NOT NULL DEFAULT '{}',
  replaces     uuid,
  consent_at   timestamptz,
  claimed_at   timestamptz,
  attempts     integer NOT NULL DEFAULT 0,
  created_at   timestamptz NOT NULL DEFAULT now(),
  created_by   uuid REFERENCES platform.operators (id),
  CHECK (state <> 'ready' OR content_type IS NOT NULL),
  CHECK ((error IS NOT NULL) = (state = 'failed'))
);
CREATE INDEX platform_course_files_course ON platform.course_files (course_id);
CREATE INDEX platform_course_files_key ON platform.course_files (blob_key);

GRANT SELECT, INSERT, UPDATE ON platform.courses TO tendline_rw;
GRANT SELECT, INSERT, UPDATE, DELETE ON platform.course_tenants, platform.course_files TO tendline_rw;
ALTER TABLE platform.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform.course_tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform.course_files ENABLE ROW LEVEL SECURITY;
CREATE POLICY operator_all ON platform.courses TO tendline_rw
  USING (platform.acting_operator() IS NOT NULL) WITH CHECK (platform.acting_operator() IS NOT NULL);
CREATE POLICY operator_all ON platform.course_tenants TO tendline_rw
  USING (platform.acting_operator() IS NOT NULL) WITH CHECK (platform.acting_operator() IS NOT NULL);
CREATE POLICY operator_all ON platform.course_files TO tendline_rw
  USING (platform.acting_operator() IS NOT NULL) WITH CHECK (platform.acting_operator() IS NOT NULL);

-- What one agency should have: every published course, whether it is theirs to have now, and
-- its files. The sync asks; it has no operator. Course content only: no agency's data.
CREATE FUNCTION platform.courses_for(p_tenant uuid)
  RETURNS TABLE (id uuid, version integer, wanted boolean, live jsonb, staff_roles text[], files jsonb)
  LANGUAGE sql STABLE SECURITY DEFINER
  SET search_path = pg_catalog, platform
  AS $$
    SELECT c.id, c.version,
      c.retired_at IS NULL AND coalesce(t.sent, c.all_agencies),
      c.live, c.staff_roles,
      coalesce((SELECT jsonb_agg(jsonb_build_object('id', f.id, 'kind', f.kind, 'state', f.state, 'content_type', f.content_type,
          'size_bytes', f.size_bytes, 'seconds', f.seconds, 'width', f.width, 'height', f.height, 'blob_key', f.blob_key))
        FROM platform.course_files f WHERE f.course_id = c.id AND f.state = 'ready'), '[]')
    FROM platform.courses c
    LEFT JOIN platform.course_tenants t ON t.course_id = c.id AND t.tenant_id = p_tenant
    WHERE c.live IS NOT NULL
    ORDER BY c.created_at
  $$;

-- The worker makes a console video playable the same way as an agency's. It has no
-- operator, so it takes one video at a time through these and touches nothing else.
CREATE FUNCTION platform.claim_course_video(p_stale interval)
  RETURNS TABLE (id uuid, blob_key text, parts integer, attempts integer)
  LANGUAGE sql SECURITY DEFINER
  SET search_path = pg_catalog, platform
  AS $$
    UPDATE platform.course_files f SET state = 'processing', claimed_at = now(), attempts = f.attempts + 1
    WHERE f.id = (
      SELECT w.id FROM platform.course_files w
      WHERE w.kind = 'video' AND (w.state = 'waiting' OR (w.state = 'processing' AND w.claimed_at < now() - p_stale))
      ORDER BY w.created_at LIMIT 1 FOR UPDATE SKIP LOCKED)
    RETURNING f.id, f.blob_key, f.parts, f.attempts
  $$;
CREATE FUNCTION platform.course_video_beat(p_id uuid) RETURNS void
  LANGUAGE sql SECURITY DEFINER
  SET search_path = pg_catalog, platform
  AS $$ UPDATE platform.course_files SET claimed_at = now() WHERE id = p_id AND state = 'processing' $$;
CREATE FUNCTION platform.course_video_done(p_id uuid, p_state text, p_error text, p_bytes bigint, p_seconds integer, p_width integer, p_height integer)
  RETURNS void
  LANGUAGE sql SECURITY DEFINER
  SET search_path = pg_catalog, platform
  AS $$
    UPDATE platform.course_files
    SET state = p_state, error = p_error, content_type = CASE WHEN p_state = 'ready' THEN 'video/mp4' END,
        size_bytes = coalesce(p_bytes, size_bytes), seconds = p_seconds, width = p_width, height = p_height, claimed_at = NULL
    WHERE id = p_id AND state = 'processing'
  $$;
-- Files nobody uses any more, a day after they were sent and the course last changed: taken off
-- the list here, and their bytes deleted by the worker.
CREATE FUNCTION platform.drop_unused_course_files()
  RETURNS TABLE (blob_key text, parts integer)
  LANGUAGE sql SECURITY DEFINER
  SET search_path = pg_catalog, platform
  AS $$
    WITH gone AS (
      DELETE FROM platform.course_files f USING platform.courses c
      WHERE c.id = f.course_id AND f.created_at < now() - interval '1 day' AND c.updated_at < now() - interval '1 day'
        AND coalesce(c.draft::text, '') NOT LIKE '%' || f.id || '%' AND coalesce(c.live::text, '') NOT LIKE '%' || f.id || '%'
      RETURNING f.id, f.blob_key, f.parts)
    -- A copied course may still use the same stored file.
    SELECT g.blob_key, max(g.parts) FROM gone g
    WHERE NOT EXISTS (SELECT 1 FROM platform.course_files o WHERE o.blob_key = g.blob_key AND o.id NOT IN (SELECT x.id FROM gone x))
    GROUP BY g.blob_key
  $$;
-- An upload nobody finished within a day has stopped.
CREATE FUNCTION platform.stop_stale_course_uploads() RETURNS void
  LANGUAGE sql SECURITY DEFINER
  SET search_path = pg_catalog, platform
  AS $$ UPDATE platform.course_files SET state = 'failed', error = 'stopped' WHERE state = 'uploading' AND created_at < now() - interval '1 day' $$;

REVOKE ALL ON FUNCTION platform.courses_for(uuid), platform.claim_course_video(interval), platform.course_video_beat(uuid),
  platform.course_video_done(uuid, text, text, bigint, integer, integer, integer), platform.drop_unused_course_files(), platform.stop_stale_course_uploads() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION platform.courses_for(uuid), platform.claim_course_video(interval), platform.course_video_beat(uuid),
  platform.course_video_done(uuid, text, text, bigint, integer, integer, integer), platform.drop_unused_course_files(), platform.stop_stale_course_uploads() TO tendline_rw;

-- Added to the actions there are, whichever migration ran before this one.
DO $$
DECLARE kinds text[];
BEGIN
  SELECT array_agg(m[1]) INTO kinds
    FROM pg_constraint c, regexp_matches(pg_get_constraintdef(c.oid), '''([a-z_]+)''', 'g') m
   WHERE c.conrelid = 'platform.operator_events'::regclass AND c.conname = 'operator_events_action_check';
  kinds := kinds || ARRAY['course_published', 'course_sent', 'course_taken_back', 'course_retired', 'course_restored'];
  ALTER TABLE platform.operator_events DROP CONSTRAINT operator_events_action_check;
  EXECUTE format('ALTER TABLE platform.operator_events ADD CONSTRAINT operator_events_action_check CHECK (action IN (%s))',
    (SELECT string_agg(DISTINCT quote_literal(k), ', ') FROM unnest(kinds) k));
END $$;
