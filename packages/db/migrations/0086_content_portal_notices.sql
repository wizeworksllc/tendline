-- CONTENT-07: one email to each family member or facility contact with a
-- portal sign-in when an item addressed to them goes live. The email says only
-- "New announcement from {agency}" and links to the portal. One row per item
-- and sign-in, so nobody gets the same item twice; the worker writes them with
-- no person (scope all). The portal never reads or writes them.
CREATE TABLE app.content_portal_notices (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  item_id    uuid NOT NULL,
  user_id    uuid NOT NULL REFERENCES auth."user" (id),
  sent_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, item_id, user_id),
  FOREIGN KEY (tenant_id, item_id) REFERENCES app.content_items (tenant_id, id)
);
CALL platform.make_tenant_owned('app.content_portal_notices', 'SELECT, INSERT');

CREATE POLICY portal_closed ON app.content_portal_notices AS RESTRICTIVE
  USING (NOT app.is_portal()) WITH CHECK (NOT app.is_portal());
