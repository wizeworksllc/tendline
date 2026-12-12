-- CRISIS-06, PLAT-10: calls to the agency's crisis number through the phone
-- add-on (phone_integration). Each call is rung through to whoever is on call
-- and kept here until the consultant logs it; the log then points back to it.
-- The caller's number is client data: here only, never in a log or a URL.
CREATE TABLE app.phone_calls (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  provider_call_id  text NOT NULL CHECK (length(provider_call_id) BETWEEN 1 AND 120),
  from_number       text NOT NULL CHECK (length(from_number) BETWEEN 1 AND 40),
  received_at       timestamptz NOT NULL DEFAULT now(),
  routed_to         uuid,
  state             text NOT NULL DEFAULT 'ringing' CHECK (state IN ('ringing', 'answered', 'ended', 'missed')),
  seconds           integer CHECK (seconds >= 0),
  crisis_call_id    uuid,
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, provider_call_id),
  UNIQUE (tenant_id, crisis_call_id),
  FOREIGN KEY (tenant_id, routed_to) REFERENCES app.staff (tenant_id, id),
  FOREIGN KEY (tenant_id, crisis_call_id) REFERENCES app.crisis_calls (tenant_id, id)
);
CREATE INDEX phone_calls_open ON app.phone_calls (tenant_id, received_at) WHERE crisis_call_id IS NULL;
CALL platform.make_tenant_owned('app.phone_calls', 'SELECT, INSERT, UPDATE');

-- Closed to a portal session (0035).
CREATE POLICY portal_closed ON app.phone_calls AS RESTRICTIVE
  USING (NOT app.is_portal()) WITH CHECK (NOT app.is_portal());
