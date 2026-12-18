-- CAL-02 (D-86): one calendar per staff member, connected by the person
-- themselves. Staff data, never client data. The provider's tokens are not
-- here: token_ref is an opaque reference the calendar adapter keeps them under
-- (the vault, once a real provider lands; the test provider needs none).
--
-- state: connected; needs_attention when the provider refused (problem says
-- why, and the sync tries again later); removing once the person disconnects
-- or is made inactive, until Tendline has taken its events back out and the
-- row is deleted.
--
-- Each person sees their own; Owner and Operations see everyone's (the settings
-- page counts them, and making someone inactive disconnects them). Jobs with no
-- person count as the office (app.is_office()). Closed to a portal session.
CREATE TABLE app.calendar_connections (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  staff_id      uuid NOT NULL,
  provider      text NOT NULL CHECK (provider IN ('google', 'microsoft', 'test')),
  -- The account the provider named, such as the calendar's email address.
  account       text NOT NULL CHECK (char_length(account) BETWEEN 1 AND 200),
  token_ref     text NOT NULL CHECK (char_length(token_ref) BETWEEN 1 AND 200),
  -- The app the person connected from: event links open there.
  app           text NOT NULL CHECK (app IN ('staff', 'field')),
  state         text NOT NULL DEFAULT 'connected' CHECK (state IN ('connected', 'needs_attention', 'removing')),
  problem       text CHECK (problem IN ('access_ended', 'provider_failed')),
  connected_at  timestamptz NOT NULL DEFAULT now(),
  synced_at     timestamptz,
  -- A sync or removal holds the row until then, so the API and the worker never send the same event twice.
  busy_until    timestamptz,
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, id, staff_id),
  UNIQUE (tenant_id, staff_id),
  FOREIGN KEY (tenant_id, staff_id) REFERENCES app.staff (tenant_id, id),
  CHECK ((state = 'needs_attention') = (problem IS NOT NULL))
);
CALL platform.make_tenant_owned('app.calendar_connections', 'SELECT, INSERT, UPDATE, DELETE');
CREATE POLICY own_or_office ON app.calendar_connections AS RESTRICTIVE
  USING (app.is_office() OR staff_id = app.current_staff_id())
  WITH CHECK (app.is_office() OR staff_id = app.current_staff_id());
CREATE POLICY portal_closed ON app.calendar_connections AS RESTRICTIVE
  USING (NOT app.is_portal()) WITH CHECK (NOT app.is_portal());
