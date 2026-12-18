-- CAL-03 (D-86): the events Tendline keeps in a person's calendar, one row per
-- connection and item. The sync compares each item's fingerprint (a hash of
-- the event it would send) with the one here and calls the provider only for
-- what was added, changed or removed. An item that ended before the sync
-- window (7 days back) is let go: its event stays in the calendar as it was.
-- IDs, kinds and hashes only; the event's words are never kept.
CREATE TABLE app.calendar_event_links (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id      uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  connection_id  uuid NOT NULL,
  staff_id       uuid NOT NULL,
  source_kind    text NOT NULL CHECK (source_kind IN ('visit', 'facility_session', 'supervision', 'time_off', 'company_event')),
  source_id      uuid NOT NULL,
  event_id       text NOT NULL CHECK (char_length(event_id) BETWEEN 1 AND 300),
  fingerprint    text NOT NULL CHECK (fingerprint ~ '^[0-9a-f]{64}$'),
  -- When the item ends, so one past the window is let go rather than removed.
  ends_at        timestamptz NOT NULL,
  synced_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, connection_id, source_kind, source_id),
  FOREIGN KEY (tenant_id, connection_id, staff_id) REFERENCES app.calendar_connections (tenant_id, id, staff_id) ON DELETE CASCADE
);
CALL platform.make_tenant_owned('app.calendar_event_links', 'SELECT, INSERT, UPDATE, DELETE');
CREATE POLICY own_or_office ON app.calendar_event_links AS RESTRICTIVE
  USING (app.is_office() OR staff_id = app.current_staff_id())
  WITH CHECK (app.is_office() OR staff_id = app.current_staff_id());
CREATE POLICY portal_closed ON app.calendar_event_links AS RESTRICTIVE
  USING (NOT app.is_portal()) WITH CHECK (NOT app.is_portal());
