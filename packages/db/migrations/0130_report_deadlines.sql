-- 0130 Clinical report deadlines (RPT-01 to RPT-04, D-69)
--
-- A report is a plan made from one of the agency's plan templates (a progress
-- report, an assessment). A schedule on a client says which template, who
-- writes it, the first due day and how often it repeats. Each due report is a
-- row: it starts not started and is met when a plan of that template's type for
-- the client is made final. Meeting one makes the next one, a set number of
-- months later. Both tables name the client, so they follow the client's scope
-- (0031) and are closed to the portal (0035).

CREATE TABLE app.report_deadlines (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  client_id     uuid NOT NULL,
  template_id   uuid NOT NULL,
  writer_id     uuid NOT NULL,
  first_due     date NOT NULL,
  -- Months between reports; null for a report due once.
  every_months  integer CHECK (every_months BETWEEN 1 AND 12),
  created_at    timestamptz NOT NULL DEFAULT now(),
  created_by    uuid,
  -- A stopped schedule makes no more reports; what it made stays.
  ended_at      timestamptz,
  ended_by      uuid,
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, client_id) REFERENCES app.clients (tenant_id, id),
  FOREIGN KEY (tenant_id, template_id) REFERENCES app.plan_templates (tenant_id, id),
  FOREIGN KEY (tenant_id, writer_id) REFERENCES app.staff (tenant_id, id),
  FOREIGN KEY (tenant_id, created_by) REFERENCES app.staff (tenant_id, id),
  FOREIGN KEY (tenant_id, ended_by) REFERENCES app.staff (tenant_id, id),
  CHECK (ended_by IS NULL OR ended_at IS NOT NULL)
);
-- One running schedule per client and kind of report.
CREATE UNIQUE INDEX report_deadlines_one_running ON app.report_deadlines (tenant_id, client_id, template_id) WHERE ended_at IS NULL;
CALL platform.make_tenant_owned('app.report_deadlines', 'SELECT, INSERT, UPDATE');

CREATE TABLE app.reports_due (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  deadline_id   uuid NOT NULL,
  client_id     uuid NOT NULL,
  due_on        date NOT NULL,
  -- From when a final plan counts for this report: the schedule's start, or the
  -- moment the report before it was met. A plan made final earlier belongs to an
  -- earlier report.
  opened_at     timestamptz NOT NULL DEFAULT now(),
  met_plan_id   uuid,
  met_at        timestamptz,
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, deadline_id, due_on),
  UNIQUE (tenant_id, met_plan_id),
  FOREIGN KEY (tenant_id, deadline_id) REFERENCES app.report_deadlines (tenant_id, id),
  FOREIGN KEY (tenant_id, client_id) REFERENCES app.clients (tenant_id, id),
  FOREIGN KEY (tenant_id, met_plan_id) REFERENCES app.plans (tenant_id, id),
  CHECK ((met_plan_id IS NULL) = (met_at IS NULL))
);
CREATE INDEX reports_due_open ON app.reports_due (tenant_id, due_on) WHERE met_at IS NULL;
CALL platform.make_tenant_owned('app.reports_due', 'SELECT, INSERT, UPDATE, DELETE');

-- A due report's client is its schedule's client.
CREATE FUNCTION app.report_due_client() RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = pg_catalog, app
  AS $$
  BEGIN
    IF NOT EXISTS (SELECT 1 FROM app.report_deadlines d WHERE d.id = NEW.deadline_id AND d.client_id = NEW.client_id) THEN
      RAISE EXCEPTION 'a due report belongs to its schedule''s client' USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
  END $$;
CREATE TRIGGER report_due_client BEFORE INSERT OR UPDATE OF deadline_id, client_id ON app.reports_due
  FOR EACH ROW EXECUTE FUNCTION app.report_due_client();

-- PLAT-01: the client's scope (0031).
CREATE POLICY client_scope ON app.report_deadlines AS RESTRICTIVE
  USING (app.client_is_own(client_id)) WITH CHECK (app.client_is_own(client_id));
CREATE POLICY client_scope ON app.reports_due AS RESTRICTIVE
  USING (app.client_is_own(client_id)) WITH CHECK (app.client_is_own(client_id));

-- Closed to a portal session (0035).
CREATE POLICY portal_closed ON app.report_deadlines AS RESTRICTIVE
  USING (NOT app.is_portal()) WITH CHECK (NOT app.is_portal());
CREATE POLICY portal_closed ON app.reports_due AS RESTRICTIVE
  USING (NOT app.is_portal()) WITH CHECK (NOT app.is_portal());

-- RPT-03: days before the due day the writer and their supervisor hear, beside
-- the fixed 60 and 30.
ALTER TABLE app.agency_settings
  ADD COLUMN report_alert_days integer[] NOT NULL DEFAULT '{}'
    CHECK (cardinality(report_alert_days) <= 4 AND 1 <= ALL (report_alert_days) AND 120 >= ALL (report_alert_days));

-- RPT-03: the notices. Kinds are added to the list as it stands, so a kind
-- another migration added is kept.
DO $$
DECLARE kinds text[];
BEGIN
  SELECT array_agg(DISTINCT m[1]) INTO kinds
    FROM pg_constraint c, regexp_matches(pg_get_constraintdef(c.oid), '''([a-z_]+)''', 'g') AS m
   WHERE c.conrelid = 'app.notifications'::regclass AND c.conname = 'notifications_kind_check';
  kinds := kinds || ARRAY['report_due', 'report_late'];
  ALTER TABLE app.notifications DROP CONSTRAINT notifications_kind_check;
  EXECUTE format('ALTER TABLE app.notifications ADD CONSTRAINT notifications_kind_check CHECK (kind IN (%s))',
    (SELECT string_agg(DISTINCT quote_literal(k), ', ') FROM unnest(kinds) k));
END $$;

-- RPT-04: the Reports due tab can be emailed like the other reports (DASH-05).
ALTER TABLE app.report_schedules DROP CONSTRAINT report_schedules_report_check;
ALTER TABLE app.report_schedules ADD CONSTRAINT report_schedules_report_check
  CHECK (report IN ('hours', 'verification', 'referrals', 'authorizations', 'billing', 'crisis', 'credentials', 'training', 'deadlines'));
