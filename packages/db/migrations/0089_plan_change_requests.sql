-- CLIENT-02, PORTAL-03: a family member or facility contact who is asked to
-- sign a plan in the portal asks for a change instead, with a note. Staff see
-- "Changes requested" on the plan and mark the request answered once they
-- have called back or sent a new version. One open request per signer.
CREATE TABLE app.plan_change_requests (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  plan_id      uuid NOT NULL,
  signer_id    uuid NOT NULL,
  contact_id   uuid NOT NULL,
  client_id    uuid NOT NULL,
  note         text NOT NULL CHECK (char_length(btrim(note)) BETWEEN 1 AND 1000),
  asked_at     timestamptz NOT NULL DEFAULT now(),
  answered_at  timestamptz,
  answered_by  uuid,
  CHECK (answered_by IS NULL OR answered_at IS NOT NULL),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, plan_id) REFERENCES app.plans (tenant_id, id),
  FOREIGN KEY (tenant_id, signer_id) REFERENCES app.plan_signers (tenant_id, id),
  FOREIGN KEY (tenant_id, contact_id, client_id) REFERENCES app.client_contacts (tenant_id, id, client_id),
  FOREIGN KEY (tenant_id, answered_by) REFERENCES app.staff (tenant_id, id)
);
CREATE UNIQUE INDEX plan_change_requests_open ON app.plan_change_requests (tenant_id, signer_id) WHERE answered_at IS NULL;
CREATE INDEX plan_change_requests_plan ON app.plan_change_requests (tenant_id, plan_id);
CALL platform.make_tenant_owned('app.plan_change_requests', 'SELECT, INSERT, UPDATE');

-- Client scope (0031): a request follows its client.
CREATE POLICY client_scope ON app.plan_change_requests AS RESTRICTIVE
  USING (app.client_is_own(client_id)) WITH CHECK (app.client_is_own(client_id));

-- The portal (0035): a person reads and adds their own contacts' requests only,
-- and never answers one. Staff answer requests and never add one; with no
-- person (moving an agency to its own database) rows are written as they are.
CREATE POLICY portal_own ON app.plan_change_requests AS RESTRICTIVE FOR SELECT
  USING (NOT app.is_portal() OR contact_id IN (SELECT k.id FROM app.client_contacts k));
CREATE POLICY portal_insert ON app.plan_change_requests AS RESTRICTIVE FOR INSERT
  WITH CHECK (
    (app.is_portal() AND contact_id IN (SELECT k.id FROM app.client_contacts k))
    OR (NOT app.is_portal() AND app.current_staff_id() IS NULL)
  );
CREATE POLICY staff_answer ON app.plan_change_requests AS RESTRICTIVE FOR UPDATE
  USING (NOT app.is_portal()) WITH CHECK (NOT app.is_portal());
