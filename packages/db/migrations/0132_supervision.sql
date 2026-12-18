-- 0132 Supervision (SUP-01 to SUP-03, D-71)
--
-- A supervisor logs each supervision: who led it, the people supervised (one,
-- or several for a group), the day, the minutes, individual or group, in
-- person or remote. Who was there and for how long is staff data, so every
-- reader of supervision counts the same minutes. The client observed and the
-- notes are client data: they sit in their own table, follow the client's
-- scope (0031) when a client is named, and are closed to the portal (0035).
-- The monthly target is two agency settings.

CREATE TABLE app.supervisions (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id      uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  supervisor_id  uuid NOT NULL,
  day            date NOT NULL,
  minutes        integer NOT NULL CHECK (minutes BETWEEN 5 AND 480),
  kind           text NOT NULL CHECK (kind IN ('individual', 'group')),
  mode           text NOT NULL CHECK (mode IN ('in_person', 'remote')),
  created_at     timestamptz NOT NULL DEFAULT now(),
  created_by     uuid,
  updated_at     timestamptz NOT NULL DEFAULT now(),
  updated_by     uuid,
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, supervisor_id) REFERENCES app.staff (tenant_id, id),
  FOREIGN KEY (tenant_id, created_by) REFERENCES app.staff (tenant_id, id),
  FOREIGN KEY (tenant_id, updated_by) REFERENCES app.staff (tenant_id, id)
);
CREATE INDEX supervisions_day ON app.supervisions (tenant_id, day);
CALL platform.make_tenant_owned('app.supervisions', 'SELECT, INSERT, UPDATE, DELETE');

CREATE TABLE app.supervision_people (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  supervision_id  uuid NOT NULL,
  staff_id        uuid NOT NULL,
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, supervision_id, staff_id),
  FOREIGN KEY (tenant_id, supervision_id) REFERENCES app.supervisions (tenant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (tenant_id, staff_id) REFERENCES app.staff (tenant_id, id)
);
CREATE INDEX supervision_people_staff ON app.supervision_people (tenant_id, staff_id);
CALL platform.make_tenant_owned('app.supervision_people', 'SELECT, INSERT, DELETE');

CREATE TABLE app.supervision_notes (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  supervision_id  uuid NOT NULL,
  client_id       uuid,
  notes           text CHECK (char_length(notes) <= 2000),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, supervision_id),
  FOREIGN KEY (tenant_id, supervision_id) REFERENCES app.supervisions (tenant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (tenant_id, client_id) REFERENCES app.clients (tenant_id, id),
  CHECK (client_id IS NOT NULL OR notes IS NOT NULL)
);
CALL platform.make_tenant_owned('app.supervision_notes', 'SELECT, INSERT, UPDATE, DELETE');

-- PLAT-01: a named client's scope (0031).
CREATE POLICY client_scope ON app.supervision_notes AS RESTRICTIVE
  USING (client_id IS NULL OR app.client_is_own(client_id))
  WITH CHECK (client_id IS NULL OR app.client_is_own(client_id));

-- Closed to a portal session (0035).
CREATE POLICY portal_closed ON app.supervisions AS RESTRICTIVE
  USING (NOT app.is_portal()) WITH CHECK (NOT app.is_portal());
CREATE POLICY portal_closed ON app.supervision_people AS RESTRICTIVE
  USING (NOT app.is_portal()) WITH CHECK (NOT app.is_portal());
CREATE POLICY portal_closed ON app.supervision_notes AS RESTRICTIVE
  USING (NOT app.is_portal()) WITH CHECK (NOT app.is_portal());

-- SUP-02: the monthly target, 5% of delivered hours and 2 meetings at first.
ALTER TABLE app.agency_settings
  ADD COLUMN supervision_percent numeric(3, 1) NOT NULL DEFAULT 5 CHECK (supervision_percent BETWEEN 1 AND 50),
  ADD COLUMN supervision_meetings integer NOT NULL DEFAULT 2 CHECK (supervision_meetings BETWEEN 0 AND 10);

-- SUP-03: the Supervision tab can be emailed like the other reports (DASH-05).
-- The report is added to the list as it stands, so one another migration added is kept.
DO $$
DECLARE reports text[];
BEGIN
  SELECT array_agg(DISTINCT m[1]) INTO reports
    FROM pg_constraint c, regexp_matches(pg_get_constraintdef(c.oid), '''([a-z_]+)''', 'g') AS m
   WHERE c.conrelid = 'app.report_schedules'::regclass AND c.conname = 'report_schedules_report_check';
  reports := reports || ARRAY['supervision'];
  ALTER TABLE app.report_schedules DROP CONSTRAINT report_schedules_report_check;
  EXECUTE format('ALTER TABLE app.report_schedules ADD CONSTRAINT report_schedules_report_check CHECK (report IN (%s))',
    (SELECT string_agg(DISTINCT quote_literal(r), ', ') FROM unnest(reports) r));
END $$;
