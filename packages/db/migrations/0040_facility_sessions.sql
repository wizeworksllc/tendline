-- 0040 Facility sessions (VISIT-10, BILL-07)
-- Training or consulting at a facility for its staff, with no client. It is
-- booked like a visit, checked into with no card (the phone's location is
-- checked against the facility's address), and billed to the facility's
-- private-pay customer by hours. It holds no client data: the topic names
-- what was taught, never a person.

CREATE TABLE app.facility_sessions (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id             uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  facility_id           uuid NOT NULL,
  staff_id              uuid NOT NULL,
  service               text NOT NULL CHECK (service IN ('consulting', 'training')),
  topic                 text CHECK (char_length(topic) BETWEEN 1 AND 200),
  scheduled_start       timestamptz NOT NULL,
  scheduled_end         timestamptz NOT NULL CHECK (scheduled_end > scheduled_start),
  status                text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'in_progress', 'done', 'cancelled')),
  check_in_at           timestamptz,
  check_in_lat          numeric(9, 6),
  check_in_lng          numeric(9, 6),
  check_in_accuracy_m   integer,
  check_out_at          timestamptz CHECK (check_out_at >= check_in_at),
  check_out_lat         numeric(9, 6),
  check_out_lng         numeric(9, 6),
  check_out_accuracy_m  integer,
  offline               boolean NOT NULL DEFAULT false,
  verification          text CHECK (verification IN ('verified', 'flagged')),
  flags                 jsonb NOT NULL DEFAULT '[]',
  cancel_reason         text CHECK (char_length(cancel_reason) BETWEEN 1 AND 500),
  -- The private-pay invoice line that bills it. Removing the line from a draft frees the session.
  invoice_line_id       uuid,
  created_at            timestamptz NOT NULL DEFAULT now(),
  created_by            uuid,
  updated_at            timestamptz NOT NULL DEFAULT now(),
  updated_by            uuid,
  UNIQUE (tenant_id, id),
  CONSTRAINT facility_sessions_cancelled CHECK ((status = 'cancelled') = (cancel_reason IS NOT NULL)),
  CONSTRAINT facility_sessions_checked_in CHECK ((status IN ('in_progress', 'done')) = (check_in_at IS NOT NULL)),
  CONSTRAINT facility_sessions_done CHECK ((status = 'done') = (check_out_at IS NOT NULL)),
  CONSTRAINT facility_sessions_billed_when_done CHECK (invoice_line_id IS NULL OR status = 'done'),
  FOREIGN KEY (tenant_id, facility_id) REFERENCES app.facilities (tenant_id, id),
  FOREIGN KEY (tenant_id, staff_id) REFERENCES app.staff (tenant_id, id),
  FOREIGN KEY (tenant_id, invoice_line_id) REFERENCES app.private_invoice_lines (tenant_id, id) ON DELETE SET NULL (invoice_line_id),
  FOREIGN KEY (tenant_id, created_by) REFERENCES app.staff (tenant_id, id),
  FOREIGN KEY (tenant_id, updated_by) REFERENCES app.staff (tenant_id, id)
);
CREATE INDEX facility_sessions_staff_start ON app.facility_sessions (tenant_id, staff_id, scheduled_start);
CREATE INDEX facility_sessions_facility_start ON app.facility_sessions (tenant_id, facility_id, scheduled_start);
CREATE UNIQUE INDEX facility_sessions_line ON app.facility_sessions (tenant_id, invoice_line_id) WHERE invoice_line_id IS NOT NULL;
CALL platform.make_tenant_owned('app.facility_sessions', 'SELECT, INSERT, UPDATE');
