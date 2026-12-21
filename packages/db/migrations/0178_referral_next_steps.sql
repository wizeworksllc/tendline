-- 0178 Every referral has a next step (REF-03, REF-04, REF-05, REF-06, D-117)
--
-- After the first answer a referral could wait for weeks with no date. Now an
-- open or waitlisted referral holds what comes next, on which day and who does
-- it. A contact says how it went and with whom: only a talk with the Service
-- Coordinator stops the 24-hour clock, a message does not. A waitlist or a
-- decline has a reason from a list, so reports can count them. The details can
-- be fixed while the referral is open; how, when and why it came stay as they
-- arrived. An accepted or declined referral does not change.

ALTER TABLE app.referrals
  ADD COLUMN next_step     text CHECK (next_step IN ('call_back', 'call_family', 'wait_ipp', 'wait_papers', 'decide', 'look_again')),
  ADD COLUMN next_on       date,
  ADD COLUMN next_staff_id uuid,
  ADD COLUMN updated_at    timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN updated_by    uuid,
  ADD FOREIGN KEY (tenant_id, next_staff_id) REFERENCES app.staff (tenant_id, id),
  ADD CONSTRAINT referrals_next_step_has_day CHECK ((next_step IS NULL) = (next_on IS NULL) AND (next_step IS NOT NULL OR next_staff_id IS NULL)),
  ADD CONSTRAINT referrals_final_has_no_next CHECK (status NOT IN ('accepted', 'declined') OR next_step IS NULL);
CREATE INDEX referrals_next ON app.referrals (tenant_id, next_on) WHERE next_on IS NOT NULL;

ALTER TABLE app.referral_events
  -- status: it came in, or was accepted, waitlisted or declined. contact: someone called or wrote.
  -- email: the coordinator was sent the decision. details: a detail was fixed. file: a file was added.
  ADD COLUMN kind     text NOT NULL DEFAULT 'status' CHECK (kind IN ('status', 'contact', 'email', 'details', 'file')),
  ADD COLUMN how      text CHECK (how IN ('phone', 'email', 'video', 'in_person')),
  ADD COLUMN with_who text CHECK (with_who IN ('coordinator', 'guardian')),
  -- contact: they talked. email: it went out.
  ADD COLUMN reached  boolean,
  ADD COLUMN reason   text CHECK (reason IN ('no_hours', 'no_staff_near', 'no_language', 'wait_family', 'wait_papers', 'outside_area', 'age', 'not_our_service', 'chose_other', 'other')),
  ADD CONSTRAINT referral_events_contact CHECK ((kind = 'contact') = (how IS NOT NULL) AND (kind = 'contact') = (with_who IS NOT NULL) AND (kind IN ('contact', 'email')) = (reached IS NOT NULL)),
  ADD CONSTRAINT referral_events_reason CHECK (reason IS NULL OR (kind = 'status' AND status IN ('declined', 'waitlisted')));

-- A decline or a waitlist still always says why: with a reason from the list, or in words. "Other" needs the words.
ALTER TABLE app.referral_events DROP CONSTRAINT referral_events_check;
ALTER TABLE app.referral_events ADD CONSTRAINT referral_events_says_why
  CHECK (kind <> 'status' OR status NOT IN ('declined', 'waitlisted') OR note <> '' OR (reason IS NOT NULL AND reason <> 'other'));

ALTER TABLE app.referral_files ADD COLUMN uploaded_by uuid;

CREATE OR REPLACE FUNCTION app.protect_referral() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
  BEGIN
    IF (NEW.received_at, NEW.source, NEW.reason, NEW.respond_by, NEW.created_at, NEW.created_by)
       IS DISTINCT FROM
       (OLD.received_at, OLD.source, OLD.reason, OLD.respond_by, OLD.created_at, OLD.created_by) THEN
      RAISE EXCEPTION 'how, when and why a referral came stay as they arrived' USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF OLD.status IN ('accepted', 'declined')
       AND (NEW.status, NEW.regional_center_id, NEW.coordinator_name, NEW.coordinator_email, NEW.coordinator_phone,
            NEW.first_name, NEW.last_name, NEW.dob, NEW.uci, NEW.language, NEW.service, NEW.city, NEW.urgency, NEW.diagnosis, NEW.behaviors,
            NEW.risks, NEW.living, NEW.school, NEW.guardian_name, NEW.guardian_role, NEW.guardian_phone, NEW.interpreter)
           IS DISTINCT FROM
           (OLD.status, OLD.regional_center_id, OLD.coordinator_name, OLD.coordinator_email, OLD.coordinator_phone,
            OLD.first_name, OLD.last_name, OLD.dob, OLD.uci, OLD.language, OLD.service, OLD.city, OLD.urgency, OLD.diagnosis, OLD.behaviors,
            OLD.risks, OLD.living, OLD.school, OLD.guardian_name, OLD.guardian_role, OLD.guardian_phone, OLD.interpreter) THEN
      RAISE EXCEPTION 'an accepted or declined referral is final' USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF OLD.responded_at IS NOT NULL AND NEW.responded_at IS DISTINCT FROM OLD.responded_at THEN
      RAISE EXCEPTION 'the first response time does not change' USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF OLD.client_id IS NOT NULL AND NEW.client_id IS DISTINCT FROM OLD.client_id THEN
      RAISE EXCEPTION 'a referral stays linked to its client' USING ERRCODE = 'insufficient_privilege';
    END IF;
    RETURN NEW;
  END
  $$;

-- 'referral_next_step' tells the person who does the next step that its day has come.
DO $$
DECLARE kinds text[];
BEGIN
  SELECT array_agg(DISTINCT m[1]) INTO kinds
    FROM pg_constraint c, regexp_matches(pg_get_constraintdef(c.oid), '''([a-z_]+)''', 'g') AS m
   WHERE c.conrelid = 'app.notifications'::regclass AND c.conname = 'notifications_kind_check';
  kinds := kinds || ARRAY['referral_next_step'];
  ALTER TABLE app.notifications DROP CONSTRAINT notifications_kind_check;
  EXECUTE format('ALTER TABLE app.notifications ADD CONSTRAINT notifications_kind_check CHECK (kind IN (%s))',
    (SELECT string_agg(DISTINCT quote_literal(k), ', ') FROM unnest(kinds) k));
END $$;
