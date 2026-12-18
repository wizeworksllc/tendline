-- 0147 Staff messages (MSG-01 to MSG-04, D-75)
--
-- Staff talk to each other one to one, or in a named group, in the staff and
-- consultant apps. Families and facility contacts are never in it: every table
-- here is closed to a portal session.
--
-- A message may name a client, so messages are client data: only the people
-- in a conversation read them, the API audits each opening, and no notice or
-- email quotes them. A sender may take a message back for 5 minutes; after
-- that it stays. A person made inactive leaves every conversation
-- (leavers.ts); what they wrote stays.
--
-- Who sees what: a conversation's current members see it and its messages.
-- Its maker also sees the conversation row (to add the first members), never
-- its messages unless they are a member. Owner and Operations see who is in
-- which conversation (so deactivating someone can take them out), never the
-- messages.

CREATE TABLE app.conversations (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  kind            text NOT NULL CHECK (kind IN ('direct', 'group')),
  -- A group's name; a one-to-one conversation has none.
  name            text CHECK (char_length(btrim(name)) BETWEEN 1 AND 80),
  -- A one-to-one conversation's two people, lowest id first: one conversation per pair.
  direct_key      text,
  created_by      uuid NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  last_message_at timestamptz,
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, direct_key),
  FOREIGN KEY (tenant_id, created_by) REFERENCES app.staff (tenant_id, id),
  CHECK ((kind = 'group') = (name IS NOT NULL)),
  CHECK ((kind = 'direct') = (direct_key IS NOT NULL))
);
CALL platform.make_tenant_owned('app.conversations', 'SELECT, INSERT, UPDATE');

CREATE TABLE app.conversation_members (
  id              uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  conversation_id uuid NOT NULL,
  staff_id        uuid NOT NULL,
  joined_at       timestamptz NOT NULL DEFAULT now(),
  -- When they left (a group) or were made inactive. They no longer read it.
  left_at         timestamptz,
  -- Messages after this are unread for them.
  last_read_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, conversation_id, staff_id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, conversation_id) REFERENCES app.conversations (tenant_id, id),
  FOREIGN KEY (tenant_id, staff_id) REFERENCES app.staff (tenant_id, id)
);
CREATE INDEX conversation_members_staff ON app.conversation_members (tenant_id, staff_id) WHERE left_at IS NULL;
CALL platform.make_tenant_owned('app.conversation_members', 'SELECT, INSERT, UPDATE');

-- Whether the signed-in staff member is in the conversation now. SECURITY DEFINER so the
-- policies below can ask it without asking themselves (a policy on a table that reads the
-- same table recurses); it answers only for the current tenant and person.
CREATE FUNCTION app.in_conversation(cid uuid) RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER
  SET search_path = pg_catalog, app
  AS $$
    SELECT EXISTS (
      SELECT 1 FROM app.conversation_members m
       WHERE m.conversation_id = cid
         AND m.tenant_id = app.current_tenant_id()
         AND m.staff_id = app.current_staff_id()
         AND m.left_at IS NULL)
  $$;
REVOKE ALL ON FUNCTION app.in_conversation(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.in_conversation(uuid) TO tendline_rw;

CREATE FUNCTION app.sees_conversation_members() RETURNS boolean
  LANGUAGE sql STABLE
  AS $$
    SELECT string_to_array(coalesce(current_setting('app.roles', true), ''), ',') && ARRAY['owner', 'operations']
  $$;
GRANT EXECUTE ON FUNCTION app.sees_conversation_members() TO tendline_rw;

-- Either person in a one-to-one sees that it exists (its key holds both IDs), so writing to
-- someone again finds it, even after they were made inactive and came back. Its messages
-- still need membership.
CREATE POLICY own_rows ON app.conversations AS RESTRICTIVE
  USING (app.current_staff_id() IS NULL OR app.in_conversation(id) OR created_by = app.current_staff_id()
    OR (kind = 'direct' AND app.current_staff_id()::text = ANY (string_to_array(direct_key, ':'))))
  WITH CHECK (app.current_staff_id() IS NULL OR app.in_conversation(id) OR created_by = app.current_staff_id());

-- A member sees everyone in their conversations; the office sees every membership, never a
-- message.
CREATE POLICY own_read ON app.conversation_members AS RESTRICTIVE FOR SELECT
  USING (app.current_staff_id() IS NULL OR staff_id = app.current_staff_id() OR app.in_conversation(conversation_id)
    OR app.sees_conversation_members());
-- A row is added by the conversation's maker or a current member, or a person puts themselves
-- back in their own one-to-one. The office never adds anyone, itself included.
CREATE POLICY own_add ON app.conversation_members AS RESTRICTIVE FOR INSERT
  WITH CHECK (app.current_staff_id() IS NULL OR app.in_conversation(conversation_id)
    OR EXISTS (SELECT 1 FROM app.conversations c WHERE c.id = conversation_id AND c.created_by = app.current_staff_id())
    OR (staff_id = app.current_staff_id() AND EXISTS (
      SELECT 1 FROM app.conversations c
       WHERE c.id = conversation_id AND c.kind = 'direct'
         AND app.current_staff_id()::text = ANY (string_to_array(c.direct_key, ':')))));
-- Changed by a member (read times, leaving, a person put back) and by the office when someone
-- is made inactive (MSG-04). Who and which conversation never change (the trigger below).
CREATE POLICY own_change ON app.conversation_members AS RESTRICTIVE FOR UPDATE
  USING (app.current_staff_id() IS NULL OR staff_id = app.current_staff_id() OR app.in_conversation(conversation_id)
    OR app.sees_conversation_members())
  WITH CHECK (app.current_staff_id() IS NULL OR staff_id = app.current_staff_id() OR app.in_conversation(conversation_id)
    OR app.sees_conversation_members());

CREATE FUNCTION app.protect_conversation_member() RETURNS trigger
  LANGUAGE plpgsql
  AS $f$
  BEGIN
    IF NEW.staff_id <> OLD.staff_id OR NEW.conversation_id <> OLD.conversation_id OR NEW.tenant_id <> OLD.tenant_id THEN
      RAISE EXCEPTION 'A membership keeps its person and conversation' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END
  $f$;
CREATE TRIGGER protect_conversation_member BEFORE UPDATE ON app.conversation_members
  FOR EACH ROW EXECUTE FUNCTION app.protect_conversation_member();

CREATE TABLE app.messages (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  conversation_id uuid NOT NULL,
  sender_id       uuid NOT NULL,
  body            text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 4000),
  sent_at         timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, conversation_id) REFERENCES app.conversations (tenant_id, id),
  FOREIGN KEY (tenant_id, sender_id) REFERENCES app.staff (tenant_id, id)
);
CREATE INDEX messages_conversation ON app.messages (tenant_id, conversation_id, sent_at DESC);
CALL platform.make_tenant_owned('app.messages', 'SELECT, INSERT, DELETE');

-- Only the people in the conversation read it, and each writes as themselves.
CREATE POLICY own_rows ON app.messages AS RESTRICTIVE
  USING (app.current_staff_id() IS NULL OR app.in_conversation(conversation_id))
  WITH CHECK (app.current_staff_id() IS NULL OR (sender_id = app.current_staff_id() AND app.in_conversation(conversation_id)));
CREATE POLICY own_delete ON app.messages AS RESTRICTIVE FOR DELETE
  USING (app.current_staff_id() IS NULL OR sender_id = app.current_staff_id());

-- MSG-03: a message is taken back within 5 minutes of sending, or it stays. Nothing changes it.
CREATE FUNCTION app.protect_message() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
  BEGIN
    IF app.current_staff_id() IS NOT NULL AND OLD.sent_at < now() - interval '5 minutes' THEN
      RAISE EXCEPTION 'a message stays once 5 minutes have passed' USING ERRCODE = 'insufficient_privilege';
    END IF;
    RETURN OLD;
  END
  $$;
CREATE TRIGGER messages_protect BEFORE DELETE ON app.messages
  FOR EACH ROW EXECUTE FUNCTION app.protect_message();

-- Closed to a portal session (0035).
CREATE POLICY portal_closed ON app.conversations AS RESTRICTIVE
  USING (NOT app.is_portal()) WITH CHECK (NOT app.is_portal());
CREATE POLICY portal_closed ON app.conversation_members AS RESTRICTIVE
  USING (NOT app.is_portal()) WITH CHECK (NOT app.is_portal());
CREATE POLICY portal_closed ON app.messages AS RESTRICTIVE
  USING (NOT app.is_portal()) WITH CHECK (NOT app.is_portal());

-- PLAT-04, MSG-02: a message came. The notice names nobody and quotes nothing.
DO $$
DECLARE kinds text[];
BEGIN
  SELECT array_agg(DISTINCT m[1]) INTO kinds
    FROM pg_constraint c, regexp_matches(pg_get_constraintdef(c.oid), '''([a-z_]+)''', 'g') AS m
   WHERE c.conrelid = 'app.notifications'::regclass AND c.conname = 'notifications_kind_check';
  kinds := kinds || ARRAY['message_received'];
  ALTER TABLE app.notifications DROP CONSTRAINT notifications_kind_check;
  EXECUTE format('ALTER TABLE app.notifications ADD CONSTRAINT notifications_kind_check CHECK (kind IN (%s))',
    (SELECT string_agg(DISTINCT quote_literal(k), ', ') FROM unnest(kinds) k));
END $$;
