-- DASH-05: the reports a person asked to be emailed about, and how often. The
-- email says the report is ready and links to it; it never holds the report's
-- numbers or any client detail. last_sent_on starts as the day the schedule is
-- made, so the first email waits for the next week or month.
CREATE TABLE app.report_schedules (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  staff_id      uuid NOT NULL,
  report        text NOT NULL CHECK (report IN ('hours', 'verification', 'referrals', 'authorizations', 'billing', 'crisis', 'credentials', 'training')),
  every         text NOT NULL CHECK (every IN ('week', 'month')),
  last_sent_on  date NOT NULL DEFAULT current_date,
  created_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, staff_id, report),
  FOREIGN KEY (tenant_id, staff_id) REFERENCES app.staff (tenant_id, id)
);
CALL platform.make_tenant_owned('app.report_schedules', 'SELECT, INSERT, UPDATE, DELETE');

-- A person sees and changes only their own schedules. The worker runs with no person set.
CREATE POLICY own_rows ON app.report_schedules AS RESTRICTIVE
  USING (app.current_staff_id() IS NULL OR staff_id = app.current_staff_id())
  WITH CHECK (app.current_staff_id() IS NULL OR staff_id = app.current_staff_id());
