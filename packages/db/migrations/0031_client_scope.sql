-- 0031 Client scope (PLAT-01, HIPAA minimum necessary)
--
-- Who sees which clients (docs/01-product/roles-and-permissions.md, "Data
-- scope by role"): Owner, Operations and Billing see every client. A BCBA sees
-- the clients they own and the clients of the consultants they supervise. A
-- consultant sees the clients they are on the team of, or have a visit with
-- from 30 days ago on. Crisis staff on call also see every crisis client, but
-- only the client, their plans, their contacts and the crisis calls: not
-- their visits, notes, authorizations or documents.
--
-- withTenant() works the lists out once, at the start of the transaction, and
-- sets them with set_config: app.scope is 'all' or 'limited', app.client_ids
-- holds the person's own clients and app.crisis_ids the crisis clients they
-- answer for while on call. These policies are RESTRICTIVE:
-- they narrow tenant_isolation and never widen it. Unset means 'all', for
-- system work (imports, jobs, the public website) that has no person.

-- The person's own clients.
CREATE FUNCTION app.client_is_own(cid uuid) RETURNS boolean
  LANGUAGE sql STABLE
  AS $$
    SELECT coalesce(current_setting('app.scope', true), '') <> 'limited'
        OR coalesce(cid = ANY (string_to_array(nullif(current_setting('app.client_ids', true), ''), ',')::uuid[]), false)
  $$;
GRANT EXECUTE ON FUNCTION app.client_is_own(uuid) TO tendline_rw;

-- Their own clients, and the crisis clients while they are on call.
CREATE FUNCTION app.client_in_scope(cid uuid) RETURNS boolean
  LANGUAGE sql STABLE
  AS $$
    SELECT app.client_is_own(cid)
        OR coalesce(cid = ANY (string_to_array(nullif(current_setting('app.crisis_ids', true), ''), ',')::uuid[]), false)
  $$;
GRANT EXECUTE ON FUNCTION app.client_in_scope(uuid) TO tendline_rw;

CREATE FUNCTION app.current_staff_id() RETURNS uuid
  LANGUAGE sql STABLE
  AS $$ SELECT nullif(current_setting('app.user_id', true), '')::uuid $$;
GRANT EXECUTE ON FUNCTION app.current_staff_id() TO tendline_rw;

-- Tables that name the client.
CREATE POLICY client_scope ON app.clients AS RESTRICTIVE
  USING (app.client_in_scope(id)) WITH CHECK (app.client_in_scope(id));
CREATE POLICY client_scope ON app.authorizations AS RESTRICTIVE
  USING (app.client_is_own(client_id)) WITH CHECK (app.client_is_own(client_id));
CREATE POLICY client_scope ON app.plans AS RESTRICTIVE
  USING (app.client_in_scope(client_id)) WITH CHECK (app.client_in_scope(client_id));
CREATE POLICY client_scope ON app.crisis_calls AS RESTRICTIVE
  USING (app.client_in_scope(client_id)) WITH CHECK (app.client_in_scope(client_id));
CREATE POLICY client_scope ON app.client_team AS RESTRICTIVE
  USING (app.client_is_own(client_id)) WITH CHECK (app.client_is_own(client_id));
CREATE POLICY client_scope ON app.client_contacts AS RESTRICTIVE
  USING (app.client_in_scope(client_id)) WITH CHECK (app.client_in_scope(client_id));
CREATE POLICY client_scope ON app.documents AS RESTRICTIVE
  USING (app.client_is_own(client_id)) WITH CHECK (app.client_is_own(client_id));
-- A new referral has no client yet.
CREATE POLICY client_scope ON app.referrals AS RESTRICTIVE
  USING (client_id IS NULL OR app.client_is_own(client_id)) WITH CHECK (client_id IS NULL OR app.client_is_own(client_id));
-- A person always sees the visits booked for them, whoever the client is.
CREATE POLICY client_scope ON app.visits AS RESTRICTIVE
  USING (app.client_is_own(client_id) OR staff_id = app.current_staff_id())
  WITH CHECK (app.client_is_own(client_id) OR staff_id = app.current_staff_id());

-- Tables under a visit or a plan follow it: the subquery reads the parent
-- through its own policies.
CREATE POLICY client_scope ON app.session_notes AS RESTRICTIVE
  USING (EXISTS (SELECT 1 FROM app.visits v WHERE v.id = visit_id)) WITH CHECK (EXISTS (SELECT 1 FROM app.visits v WHERE v.id = visit_id));
CREATE POLICY client_scope ON app.approvals AS RESTRICTIVE
  USING (EXISTS (SELECT 1 FROM app.visits v WHERE v.id = visit_id)) WITH CHECK (EXISTS (SELECT 1 FROM app.visits v WHERE v.id = visit_id));
CREATE POLICY client_scope ON app.trips AS RESTRICTIVE
  USING (EXISTS (SELECT 1 FROM app.visits v WHERE v.id = visit_id)) WITH CHECK (EXISTS (SELECT 1 FROM app.visits v WHERE v.id = visit_id));
CREATE POLICY client_scope ON app.visit_behaviors AS RESTRICTIVE
  USING (EXISTS (SELECT 1 FROM app.visits v WHERE v.id = visit_id)) WITH CHECK (EXISTS (SELECT 1 FROM app.visits v WHERE v.id = visit_id));
CREATE POLICY client_scope ON app.plan_signers AS RESTRICTIVE
  USING (EXISTS (SELECT 1 FROM app.plans p WHERE p.id = plan_id)) WITH CHECK (EXISTS (SELECT 1 FROM app.plans p WHERE p.id = plan_id));
