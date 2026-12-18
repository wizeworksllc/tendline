-- 0141 Questions to the office (CONTENT-10)
--
-- A staff member asks the office a question from News and library. Owner and
-- Operations read every question and answer it; the asker reads their own.
-- An answer can become a library guide: the API makes a draft article from
-- the question and the answer, without the asker's name, and the question
-- points at it (guide_item_id).
--
-- A question is about how the agency works, not about a client: the screens
-- ask people not to name one, and no notice or email quotes the words.

CREATE FUNCTION app.answers_questions() RETURNS boolean
  LANGUAGE sql STABLE
  AS $$
    SELECT string_to_array(coalesce(current_setting('app.roles', true), ''), ',') && ARRAY['owner', 'operations']
  $$;
GRANT EXECUTE ON FUNCTION app.answers_questions() TO tendline_rw;

CREATE TABLE app.office_questions (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  asked_by      uuid NOT NULL,
  question      text NOT NULL CHECK (char_length(btrim(question)) BETWEEN 1 AND 2000),
  asked_at      timestamptz NOT NULL DEFAULT now(),
  answer        text NOT NULL DEFAULT '' CHECK (char_length(answer) <= 4000),
  answered_by   uuid,
  answered_at   timestamptz,
  guide_item_id uuid,
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, asked_by) REFERENCES app.staff (tenant_id, id),
  FOREIGN KEY (tenant_id, answered_by) REFERENCES app.staff (tenant_id, id),
  FOREIGN KEY (tenant_id, guide_item_id) REFERENCES app.content_items (tenant_id, id),
  CHECK ((answered_at IS NULL) = (answered_by IS NULL)),
  CHECK (answered_at IS NULL OR char_length(btrim(answer)) >= 1),
  CHECK (guide_item_id IS NULL OR answered_at IS NOT NULL)
);
CREATE INDEX office_questions_open ON app.office_questions (tenant_id, asked_at) WHERE answered_at IS NULL;
CREATE INDEX office_questions_asker ON app.office_questions (tenant_id, asked_by, asked_at);
CALL platform.make_tenant_owned('app.office_questions', 'SELECT, INSERT, UPDATE');

CREATE POLICY own_rows ON app.office_questions AS RESTRICTIVE
  USING (app.current_staff_id() IS NULL OR app.answers_questions() OR asked_by = app.current_staff_id())
  WITH CHECK (app.current_staff_id() IS NULL OR app.answers_questions() OR asked_by = app.current_staff_id());

-- The question stays as it was asked. Only the office answers, and an answer
-- that became a guide keeps its guide.
CREATE FUNCTION app.protect_office_question() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
  BEGIN
    IF (NEW.asked_by, NEW.question, NEW.asked_at) IS DISTINCT FROM (OLD.asked_by, OLD.question, OLD.asked_at)
       OR (OLD.guide_item_id IS NOT NULL AND NEW.guide_item_id IS DISTINCT FROM OLD.guide_item_id) THEN
      RAISE EXCEPTION 'a question stays as it was asked' USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF app.current_staff_id() IS NOT NULL AND NOT app.answers_questions() THEN
      RAISE EXCEPTION 'only the office answers a question' USING ERRCODE = 'insufficient_privilege';
    END IF;
    RETURN NEW;
  END
  $$;
CREATE TRIGGER office_questions_protect BEFORE UPDATE ON app.office_questions
  FOR EACH ROW EXECUTE FUNCTION app.protect_office_question();

-- PLAT-04: a question came in (to Owner and Operations), and an answer came back (to the asker).
DO $$
DECLARE kinds text[];
BEGIN
  SELECT array_agg(DISTINCT m[1]) INTO kinds
    FROM pg_constraint c, regexp_matches(pg_get_constraintdef(c.oid), '''([a-z_]+)''', 'g') AS m
   WHERE c.conrelid = 'app.notifications'::regclass AND c.conname = 'notifications_kind_check';
  kinds := kinds || ARRAY['question_asked', 'question_answered'];
  ALTER TABLE app.notifications DROP CONSTRAINT notifications_kind_check;
  EXECUTE format('ALTER TABLE app.notifications ADD CONSTRAINT notifications_kind_check CHECK (kind IN (%s))',
    (SELECT string_agg(DISTINCT quote_literal(k), ', ') FROM unnest(kinds) k));
END $$;
