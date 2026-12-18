-- SCHED-01 to SCHED-04 (D-68): visits that repeat, and the hours staff and
-- clients are available.
--
-- A series is the rule a repeating booking was made from: the days of the week,
-- every how many weeks, and when it ends. Each visit it made is an ordinary
-- visit with series_id set, changed or cancelled on its own; "this and later
-- visits" acts on the series' scheduled visits from one onward.
--
-- Availability is a weekly pattern of wall-clock times on the agency's clock
-- (D-80): 1 is Monday and 7 is Sunday, as isodow. Booking outside it asks first;
-- with no rows at all, nothing is checked.

CREATE TABLE app.visit_series (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  client_id        uuid NOT NULL,
  authorization_id uuid NOT NULL,
  staff_id         uuid NOT NULL,
  weekdays         smallint[] NOT NULL CHECK (cardinality(weekdays) BETWEEN 1 AND 7 AND weekdays <@ '{1,2,3,4,5,6,7}'::smallint[]),
  every_weeks      smallint NOT NULL CHECK (every_weeks BETWEEN 1 AND 4),
  first_day        date NOT NULL,
  -- Ends on a day, or after a number of visits: one or the other.
  until_day        date,
  visit_count      smallint CHECK (visit_count BETWEEN 1 AND 182),
  start_time       time NOT NULL,
  end_time         time NOT NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  created_by       uuid,
  CHECK ((until_day IS NULL) <> (visit_count IS NULL)),
  CHECK (until_day IS NULL OR (until_day >= first_day AND until_day <= first_day + 182)),
  CHECK (end_time > start_time),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, client_id) REFERENCES app.clients (tenant_id, id),
  FOREIGN KEY (tenant_id, authorization_id) REFERENCES app.authorizations (tenant_id, id),
  FOREIGN KEY (tenant_id, staff_id) REFERENCES app.staff (tenant_id, id),
  FOREIGN KEY (tenant_id, created_by) REFERENCES app.staff (tenant_id, id)
);
CALL platform.make_tenant_owned('app.visit_series', 'SELECT, INSERT');

ALTER TABLE app.visits ADD COLUMN series_id uuid;
ALTER TABLE app.visits ADD CONSTRAINT visits_series
  FOREIGN KEY (tenant_id, series_id) REFERENCES app.visit_series (tenant_id, id);
CREATE INDEX visits_series ON app.visits (tenant_id, series_id, scheduled_start) WHERE series_id IS NOT NULL;

-- SCHED-03: the weekly hours a person who delivers visits can work.
CREATE TABLE app.staff_availability (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  staff_id   uuid NOT NULL,
  weekday    smallint NOT NULL CHECK (weekday BETWEEN 1 AND 7),
  starts     time NOT NULL,
  ends       time NOT NULL,
  CHECK (ends > starts),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, staff_id) REFERENCES app.staff (tenant_id, id)
);
CREATE INDEX staff_availability_staff ON app.staff_availability (tenant_id, staff_id, weekday);
CALL platform.make_tenant_owned('app.staff_availability', 'SELECT, INSERT, DELETE');

-- SCHED-04: the times that suit a client, and the times that do not.
CREATE TABLE app.client_availability (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  client_id  uuid NOT NULL,
  kind       text NOT NULL CHECK (kind IN ('suits', 'avoid')),
  weekday    smallint NOT NULL CHECK (weekday BETWEEN 1 AND 7),
  starts     time NOT NULL,
  ends       time NOT NULL,
  CHECK (ends > starts),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, client_id) REFERENCES app.clients (tenant_id, id)
);
CREATE INDEX client_availability_client ON app.client_availability (tenant_id, client_id, weekday);
CALL platform.make_tenant_owned('app.client_availability', 'SELECT, INSERT, DELETE');

-- A portal session reads neither (0035): they are the office's.
CREATE POLICY portal_closed ON app.visit_series AS RESTRICTIVE USING (NOT app.is_portal()) WITH CHECK (NOT app.is_portal());
CREATE POLICY portal_closed ON app.staff_availability AS RESTRICTIVE USING (NOT app.is_portal()) WITH CHECK (NOT app.is_portal());
CREATE POLICY portal_closed ON app.client_availability AS RESTRICTIVE USING (NOT app.is_portal()) WITH CHECK (NOT app.is_portal());
