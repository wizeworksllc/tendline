-- CONTENT-04: a family member or facility contact confirms they read a guide
-- in the portal. One row per contact and item, for the version confirmed.
-- A person with a portal sign-in may be a contact of several clients; each of
-- their contacts the item is addressed to gets a row, so each client's
-- record shows it.
CREATE TABLE app.content_contact_reads (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  item_id            uuid NOT NULL,
  contact_id         uuid NOT NULL,
  client_id          uuid NOT NULL,
  confirmed_version  integer NOT NULL CHECK (confirmed_version >= 1),
  confirmed_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, item_id, contact_id),
  FOREIGN KEY (tenant_id, item_id) REFERENCES app.content_items (tenant_id, id),
  FOREIGN KEY (tenant_id, contact_id, client_id) REFERENCES app.client_contacts (tenant_id, id, client_id)
);
CALL platform.make_tenant_owned('app.content_contact_reads', 'SELECT, INSERT, UPDATE');

-- Client scope (0031): a confirmation follows its client.
CREATE POLICY client_scope ON app.content_contact_reads AS RESTRICTIVE
  USING (app.client_is_own(client_id)) WITH CHECK (app.client_is_own(client_id));

-- The portal (0035): a person reads and writes their own contacts' rows only.
-- Staff never write them; with no person (moving an agency to its own
-- database) the rows are written as they are, as for content_reads (0058).
CREATE POLICY portal_own ON app.content_contact_reads AS RESTRICTIVE
  USING (NOT app.is_portal() OR contact_id IN (SELECT k.id FROM app.client_contacts k))
  WITH CHECK (
    (app.is_portal() AND contact_id IN (SELECT k.id FROM app.client_contacts k))
    OR (NOT app.is_portal() AND app.current_staff_id() IS NULL)
  );
