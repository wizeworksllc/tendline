-- CONTENT-09: the company calendar's events. The office (Owner and Operations)
-- adds them: a title and an optional place, each in English and Spanish, a day,
-- an optional start and end time, and who it is for (some roles, or everyone).
-- Every staff member sees the events meant for them; the office sees them all.
-- Agency holidays come from app.holidays, and who is off from time off. The
-- portal never reads this table.

CREATE TABLE app.company_events (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  title       text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 120),
  title_es    text CHECK (title_es IS NULL OR char_length(trim(title_es)) BETWEEN 1 AND 120),
  place       text CHECK (place IS NULL OR char_length(trim(place)) BETWEEN 1 AND 200),
  place_es    text CHECK (place_es IS NULL OR char_length(trim(place_es)) BETWEEN 1 AND 200),
  day         date NOT NULL,
  -- Agency time (D-26). No start time: all day. An end needs a start, and comes after it.
  starts_at   time,
  ends_at     time,
  -- Staff roles the event is for. Empty: everyone.
  for_roles   text[] NOT NULL DEFAULT '{}' CHECK (for_roles <@ ARRAY['owner', 'operations', 'billing', 'bcba', 'consultant', 'crisis']),
  archived_at timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now(),
  created_by  uuid,
  updated_at  timestamptz NOT NULL DEFAULT now(),
  updated_by  uuid,
  UNIQUE (tenant_id, id),
  CHECK (ends_at IS NULL OR (starts_at IS NOT NULL AND ends_at > starts_at))
);
CREATE INDEX company_events_day ON app.company_events (tenant_id, day) WHERE archived_at IS NULL;
-- Removed events are archived, never deleted: the audit log names them.
CALL platform.make_tenant_owned('app.company_events', 'SELECT, INSERT, UPDATE');
CREATE POLICY for_whom ON app.company_events AS RESTRICTIVE FOR SELECT
  USING (
    coalesce(current_setting('app.portal', true), '') <> 'on'
    AND (app.is_office()
         OR for_roles = '{}'
         OR for_roles && string_to_array(coalesce(current_setting('app.roles', true), ''), ','))
  );
CREATE POLICY office_only ON app.company_events AS RESTRICTIVE FOR INSERT WITH CHECK (app.is_office());
CREATE POLICY office_changes ON app.company_events AS RESTRICTIVE FOR UPDATE USING (app.is_office()) WITH CHECK (app.is_office());
