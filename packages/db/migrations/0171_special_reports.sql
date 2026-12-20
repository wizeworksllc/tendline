-- 0171 Special incident reports to a Regional Center (QA-05, QA-06, D-102)
--
-- Title 17 §54327: a vendor tells the Regional Center about a special
-- incident within 24 hours of learning of it, and sends a written report
-- within 48 hours. This replaces the part of D-76 that kept them outside
-- Tendline.
--
-- The person who reports an incident answers "Did any of these happen?"
-- (sir_answers): police called, a hospital or ER, treated by a doctor or
-- nurse, medicine missed or wrong, the individual missing, maybe abuse or
-- neglect. An empty list is "None of these"; null is a report from before the
-- question. When any answer is ticked and the incident names an individual,
-- a special report starts, To confirm. The office (Owner, Operations)
-- confirms it or says it is not needed, with a reason. The person who
-- reported it is not told either way.
--
-- A confirmed report has steps: the first report (how, when, by whom, and who
-- took it or a confirmation number), the written report sent (the same, and
-- to which centers), the other agencies told (police, APS, CPS, Community Care
-- Licensing, the long-term care ombudsman, or another), and updates after the
-- written report. A report may be withdrawn with a reason and how the center
-- was told. The clocks start when the office learned of it (learned_at),
-- which is when the incident was reported unless the office says otherwise.
--
-- Only the office sees special reports. The written report's answers
-- (written) are kept here as the form saves them.

ALTER TABLE app.incidents
  ADD COLUMN sir_answers text[]
    CHECK (sir_answers <@ ARRAY['police', 'hospital', 'treated', 'medication', 'missing', 'abuse']::text[]);

-- The answers stay as reported once the incident is reviewed, like the rest of the report.
CREATE OR REPLACE FUNCTION app.protect_incident() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
  BEGIN
    IF (NEW.reported_by, NEW.reported_at) IS DISTINCT FROM (OLD.reported_by, OLD.reported_at) THEN
      RAISE EXCEPTION 'who reported an incident, and when, stay as they were' USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF OLD.reviewed_at IS NOT NULL
       AND (NEW.occurred_at, NEW.place, NEW.kind_id, NEW.client_id, NEW.what_happened, NEW.injuries, NEW.action_taken, NEW.sir_answers)
           IS DISTINCT FROM (OLD.occurred_at, OLD.place, OLD.kind_id, OLD.client_id, OLD.what_happened, OLD.injuries, OLD.action_taken, OLD.sir_answers) THEN
      RAISE EXCEPTION 'a reviewed incident stays as it was reported' USING ERRCODE = 'insufficient_privilege';
    END IF;
    NEW.updated_at := now();
    RETURN NEW;
  END
  $$;

-- Where a center takes special incident reports.
ALTER TABLE app.regional_centers
  ADD COLUMN sir_phone    text CHECK (char_length(btrim(sir_phone)) BETWEEN 1 AND 40),
  ADD COLUMN sir_fax      text CHECK (char_length(btrim(sir_fax)) BETWEEN 1 AND 40),
  ADD COLUMN sir_form_url text CHECK (sir_form_url ~ '^https://' AND char_length(sir_form_url) <= 500);

CREATE TABLE app.special_reports (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  incident_id      uuid NOT NULL,
  state            text NOT NULL DEFAULT 'to_confirm' CHECK (state IN ('to_confirm', 'confirmed', 'not_needed', 'withdrawn')),
  -- When the office learned of it: the 24- and 48-hour clocks start here.
  learned_at       timestamptz NOT NULL,
  -- Confirmed, or not needed (with the reason).
  decided_at       timestamptz,
  decided_by       uuid,
  decided_note     text NOT NULL DEFAULT '' CHECK (char_length(decided_note) <= 1000),
  -- The first report, by phone, fax, the center's online form or another way.
  first_how        text CHECK (first_how IN ('phone', 'fax', 'online', 'other')),
  first_at         timestamptz,
  first_by         uuid,
  first_ref        text NOT NULL DEFAULT '' CHECK (char_length(first_ref) <= 200),
  -- The written report's answers, as its form saves them.
  written          jsonb NOT NULL DEFAULT '{}'::jsonb,
  sent_how         text CHECK (sent_how IN ('phone', 'fax', 'online', 'other')),
  sent_at          timestamptz,
  sent_by          uuid,
  sent_ref         text NOT NULL DEFAULT '' CHECK (char_length(sent_ref) <= 200),
  sent_to          uuid[] NOT NULL DEFAULT '{}',
  -- Withdrawn: why, and how the center was told.
  withdrawn_at     timestamptz,
  withdrawn_by     uuid,
  withdrawn_reason text NOT NULL DEFAULT '' CHECK (char_length(withdrawn_reason) <= 1000),
  withdrawn_how    text CHECK (withdrawn_how IN ('phone', 'fax', 'online', 'other')),
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, incident_id),
  FOREIGN KEY (tenant_id, incident_id) REFERENCES app.incidents (tenant_id, id),
  FOREIGN KEY (tenant_id, decided_by) REFERENCES app.staff (tenant_id, id),
  FOREIGN KEY (tenant_id, first_by) REFERENCES app.staff (tenant_id, id),
  FOREIGN KEY (tenant_id, sent_by) REFERENCES app.staff (tenant_id, id),
  FOREIGN KEY (tenant_id, withdrawn_by) REFERENCES app.staff (tenant_id, id),
  CHECK ((decided_at IS NULL) = (decided_by IS NULL)),
  CHECK (state = 'to_confirm' OR decided_at IS NOT NULL),
  CHECK (state <> 'not_needed' OR char_length(btrim(decided_note)) > 0),
  CHECK ((first_at IS NULL) = (first_how IS NULL) AND (first_at IS NULL) = (first_by IS NULL)),
  CHECK ((sent_at IS NULL) = (sent_how IS NULL) AND (sent_at IS NULL) = (sent_by IS NULL)),
  CHECK ((state = 'withdrawn') = (withdrawn_at IS NOT NULL)),
  CHECK (withdrawn_at IS NULL OR (withdrawn_by IS NOT NULL AND withdrawn_how IS NOT NULL AND char_length(btrim(withdrawn_reason)) > 0))
);
CREATE INDEX special_reports_open ON app.special_reports (tenant_id, learned_at) WHERE state IN ('to_confirm', 'confirmed');
CALL platform.make_tenant_owned('app.special_reports', 'SELECT, INSERT, UPDATE');

-- Only the office reads or changes one: Owner and Operations, or the platform itself. The
-- person who reports a flagged incident starts its report, To confirm and nothing more, and
-- never reads it back.
CREATE POLICY office_reads ON app.special_reports AS RESTRICTIVE FOR SELECT
  USING (app.current_staff_id() IS NULL OR app.reviews_all_incidents());
CREATE POLICY office_changes ON app.special_reports AS RESTRICTIVE FOR UPDATE
  USING (app.current_staff_id() IS NULL OR app.reviews_all_incidents())
  WITH CHECK (app.current_staff_id() IS NULL OR app.reviews_all_incidents());
CREATE POLICY flagged_or_office ON app.special_reports AS RESTRICTIVE FOR INSERT
  WITH CHECK (
    app.current_staff_id() IS NULL
    OR app.reviews_all_incidents()
    OR (state = 'to_confirm' AND decided_at IS NULL AND first_at IS NULL AND sent_at IS NULL
        AND EXISTS (SELECT 1 FROM app.incidents i WHERE i.id = incident_id AND i.reported_by = app.current_staff_id())));

CREATE FUNCTION app.protect_special_report() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
  BEGIN
    IF (NEW.incident_id, NEW.created_at) IS DISTINCT FROM (OLD.incident_id, OLD.created_at) THEN
      RAISE EXCEPTION 'a special report stays with its incident' USING ERRCODE = 'insufficient_privilege';
    END IF;
    -- What was sent, and when, stays as recorded.
    IF OLD.first_at IS NOT NULL AND (NEW.first_how, NEW.first_at, NEW.first_by, NEW.first_ref) IS DISTINCT FROM (OLD.first_how, OLD.first_at, OLD.first_by, OLD.first_ref) THEN
      RAISE EXCEPTION 'a first report stays as recorded' USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF OLD.sent_at IS NOT NULL AND (NEW.sent_how, NEW.sent_at, NEW.sent_by, NEW.sent_ref, NEW.sent_to, NEW.written) IS DISTINCT FROM (OLD.sent_how, OLD.sent_at, OLD.sent_by, OLD.sent_ref, OLD.sent_to, OLD.written) THEN
      RAISE EXCEPTION 'a written report stays as sent' USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF OLD.state = 'withdrawn' THEN
      RAISE EXCEPTION 'a withdrawn special report stays as it was' USING ERRCODE = 'insufficient_privilege';
    END IF;
    NEW.updated_at := now();
    RETURN NEW;
  END
  $$;
CREATE TRIGGER special_reports_protect BEFORE UPDATE ON app.special_reports
  FOR EACH ROW EXECUTE FUNCTION app.protect_special_report();

-- Other agencies told, and updates after the written report. Kept, never changed.
CREATE TABLE app.special_report_entries (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  report_id   uuid NOT NULL,
  kind        text NOT NULL CHECK (kind IN ('agency', 'update')),
  agency      text CHECK (agency IN ('police', 'aps', 'cps', 'ccl', 'ombudsman', 'other')),
  -- The office or agency's own name, as "Fresno Police Department".
  office      text NOT NULL DEFAULT '' CHECK (char_length(office) <= 200),
  how         text CHECK (how IN ('phone', 'fax', 'online', 'other')),
  at          timestamptz NOT NULL,
  by          uuid NOT NULL,
  number      text NOT NULL DEFAULT '' CHECK (char_length(number) <= 100),
  note        text NOT NULL DEFAULT '' CHECK (char_length(note) <= 2000),
  created_at  timestamptz NOT NULL DEFAULT now(),
  created_by  uuid,
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, report_id) REFERENCES app.special_reports (tenant_id, id),
  FOREIGN KEY (tenant_id, by) REFERENCES app.staff (tenant_id, id),
  FOREIGN KEY (tenant_id, created_by) REFERENCES app.staff (tenant_id, id),
  CHECK ((kind = 'agency') = (agency IS NOT NULL)),
  CHECK (kind <> 'update' OR (how IS NOT NULL AND char_length(btrim(note)) > 0)),
  CHECK (agency IS DISTINCT FROM 'other' OR char_length(btrim(office)) > 0)
);
CREATE INDEX special_report_entries_report ON app.special_report_entries (tenant_id, report_id, at);
CALL platform.make_tenant_owned('app.special_report_entries', 'SELECT, INSERT');
CREATE POLICY office_only ON app.special_report_entries AS RESTRICTIVE
  USING (app.current_staff_id() IS NULL OR app.reviews_all_incidents())
  WITH CHECK (app.current_staff_id() IS NULL OR app.reviews_all_incidents());
