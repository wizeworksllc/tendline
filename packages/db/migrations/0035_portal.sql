-- 0035 Family and facility portal (PORTAL-01, PORTAL-02, PORTAL-03)
--
-- A contact with a portal sign-in (0030) sees their own clients only:
-- withTenant() sets app.scope 'limited' with those clients, app.portal 'on'
-- and app.portal_user to their sign-in. The policies below narrow what a
-- portal session can touch further still, so a mistake in an API query can
-- never show a family something staff did not share with them.

-- PORTAL-03: a family member or facility contact signs a plan in the portal.
-- The signer row names the contact who signs; the signature is kept as the
-- strokes drawn (SVG path data), with the name typed and the moment it was made.
ALTER TABLE app.plan_signers
  ADD COLUMN contact_id  uuid,
  ADD COLUMN signed_name text CHECK (char_length(signed_name) BETWEEN 1 AND 120),
  ADD COLUMN signature   text CHECK (char_length(signature) BETWEEN 1 AND 60000),
  ADD COLUMN signed_at   timestamptz,
  ADD FOREIGN KEY (tenant_id, contact_id) REFERENCES app.client_contacts (tenant_id, id),
  ADD CONSTRAINT plan_signers_staff_or_contact CHECK (staff_id IS NULL OR contact_id IS NULL);
ALTER TABLE app.plan_signers DROP CONSTRAINT plan_signers_method_check;
ALTER TABLE app.plan_signers
  ADD CONSTRAINT plan_signers_method_check CHECK (method IN ('in_app', 'paper', 'portal')),
  ADD CONSTRAINT plan_signers_portal_signature CHECK (
    (method IS NOT DISTINCT FROM 'portal') = (signature IS NOT NULL)
    AND (signature IS NULL) = (signed_name IS NULL)
    AND (signature IS NULL) = (signed_at IS NULL)
  ),
  ADD CONSTRAINT plan_signers_portal_contact CHECK (method IS DISTINCT FROM 'portal' OR contact_id IS NOT NULL);

CREATE FUNCTION app.is_portal() RETURNS boolean
  LANGUAGE sql STABLE
  AS $$ SELECT coalesce(current_setting('app.portal', true), '') = 'on' $$;
GRANT EXECUTE ON FUNCTION app.is_portal() TO tendline_rw;

CREATE FUNCTION app.current_portal_user() RETURNS uuid
  LANGUAGE sql STABLE
  AS $$ SELECT nullif(current_setting('app.portal_user', true), '')::uuid $$;
GRANT EXECUTE ON FUNCTION app.current_portal_user() TO tendline_rw;

-- Files: only those shared with the family (CLIENT-07), never an archived one.
CREATE POLICY portal_shared ON app.documents AS RESTRICTIVE
  USING (NOT app.is_portal() OR (family_can_see AND archived_at IS NULL))
  WITH CHECK (NOT app.is_portal());

-- Plans: only versions sent for signature or final. The last portal signature
-- makes a plan final and the one before it superseded, so those may be written.
CREATE POLICY portal_sent ON app.plans AS RESTRICTIVE
  USING (NOT app.is_portal() OR status IN ('signing', 'final'))
  WITH CHECK (NOT app.is_portal() OR status IN ('final', 'superseded'));

-- Contacts: a family member sees their own rows, never the other people on the case.
CREATE POLICY portal_own ON app.client_contacts AS RESTRICTIVE
  USING (NOT app.is_portal() OR user_id = app.current_portal_user())
  WITH CHECK (NOT app.is_portal());

-- Every other table is closed to a portal session. The ones it may read are
-- named here; a new table is closed until it is added.
DO $$
DECLARE
  t text;
BEGIN
  FOR t IN
    SELECT tablename FROM pg_tables
     WHERE schemaname = 'app'
       AND tablename NOT IN ('clients', 'client_contacts', 'documents', 'plans', 'plan_signers', 'plan_templates', 'visits', 'staff', 'audit_events')
  LOOP
    EXECUTE format('CREATE POLICY portal_closed ON app.%I AS RESTRICTIVE USING (NOT app.is_portal()) WITH CHECK (NOT app.is_portal())', t);
  END LOOP;
END
$$;

-- What the portal may change: a plan signer's own signature, and the audit log.
CREATE POLICY portal_closed ON app.clients AS RESTRICTIVE FOR UPDATE USING (NOT app.is_portal());
CREATE POLICY portal_closed_insert ON app.clients AS RESTRICTIVE FOR INSERT WITH CHECK (NOT app.is_portal());
CREATE POLICY portal_closed ON app.visits AS RESTRICTIVE FOR UPDATE USING (NOT app.is_portal());
CREATE POLICY portal_closed_insert ON app.visits AS RESTRICTIVE FOR INSERT WITH CHECK (NOT app.is_portal());
CREATE POLICY portal_closed ON app.staff AS RESTRICTIVE FOR UPDATE USING (NOT app.is_portal());
CREATE POLICY portal_closed_insert ON app.staff AS RESTRICTIVE FOR INSERT WITH CHECK (NOT app.is_portal());
CREATE POLICY portal_closed ON app.plan_templates AS RESTRICTIVE FOR UPDATE USING (NOT app.is_portal());
CREATE POLICY portal_closed_insert ON app.plan_templates AS RESTRICTIVE FOR INSERT WITH CHECK (NOT app.is_portal());
CREATE POLICY portal_closed ON app.audit_events AS RESTRICTIVE FOR SELECT USING (NOT app.is_portal());
CREATE POLICY portal_closed_insert ON app.plans AS RESTRICTIVE FOR INSERT WITH CHECK (NOT app.is_portal());
CREATE POLICY portal_closed_insert ON app.plan_signers AS RESTRICTIVE FOR INSERT WITH CHECK (NOT app.is_portal());
CREATE POLICY portal_closed_delete ON app.plan_signers AS RESTRICTIVE FOR DELETE USING (NOT app.is_portal());
CREATE POLICY portal_own_signer ON app.plan_signers AS RESTRICTIVE FOR UPDATE
  USING (NOT app.is_portal() OR contact_id IN (SELECT k.id FROM app.client_contacts k));
