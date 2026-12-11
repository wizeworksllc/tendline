-- AUTH-06: what a renewal request asked the Regional Center for. One row per
-- request; the newest one shows. Tendline never emails it (D-54): staff send
-- the draft the way the Regional Center takes client details.
CREATE TABLE app.renewal_requests (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  authorization_id  uuid NOT NULL,
  client_id         uuid NOT NULL,
  units             numeric(8, 2) NOT NULL CHECK (units > 0 AND units <= 99999),
  start_date        date NOT NULL,
  end_date          date NOT NULL CHECK (end_date >= start_date),
  reason            text NOT NULL CHECK (length(reason) BETWEEN 1 AND 2000),
  requested_at      timestamptz NOT NULL DEFAULT now(),
  requested_by      uuid,
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, authorization_id) REFERENCES app.authorizations (tenant_id, id),
  FOREIGN KEY (tenant_id, client_id) REFERENCES app.clients (tenant_id, id),
  FOREIGN KEY (tenant_id, requested_by) REFERENCES app.staff (tenant_id, id)
);
CREATE INDEX renewal_requests_tenant_auth ON app.renewal_requests (tenant_id, authorization_id, requested_at DESC);
CALL platform.make_tenant_owned('app.renewal_requests', 'SELECT, INSERT');

-- PLAT-01: "Last active" on Settings: Users reads each person's newest audited action.
CREATE INDEX audit_events_tenant_actor_at ON app.audit_events (tenant_id, actor_id, at DESC);
