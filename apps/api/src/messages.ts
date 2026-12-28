// Staff messages (MSG-01 to MSG-04, D-75, D-136). Staff talk one to one or in a named
// group. A one-to-one never becomes a group: adding people to it starts a new
// group with both of them, and the one-to-one stays as it was. A message may name a client, so it is client data: only the people in
// the conversation read it (row-level security, migration 0147), each opening
// is audited, and the notice says only that a message came. A sender takes a
// message back within 5 minutes; after that it stays. A person made inactive
// leaves every conversation (releaseLeaver); what they wrote stays.
import { Hono, type Context } from "hono";
import { and, asc, desc, eq, inArray, isNull, lt, ne, notInArray, sql } from "drizzle-orm";
import { auditEvents, conversationMembers, conversations, messages, notifications, staff, stillWorking, withTenant, type Db, type Tx } from "@tendline/db";
import {
  STAFF_MESSAGE_MAX,
  MESSAGE_PAGE_SIZE,
  MESSAGE_TAKE_BACK_MINUTES,
  type Conversation,
  type ConversationList,
  type ConversationPerson,
  type ConversationSummary,
  type Message,
  type MessagePeople,
} from "@tendline/contracts";
import { audit } from "./audit.ts";
import { fail, UUID, zoneOf, type Env } from "./http.ts";
import { asBody, Invalid, requiredText } from "./parse.ts";
import { local, split } from "./time.ts";

const NOT_FOUND = "No conversation with that ID";
const NO_MESSAGE = "No message with that ID";

/** The ids a body names, each a staff id, at most STAFF_MESSAGE_MAX.members, without the reader. */
function staffIds(v: unknown, me: string): string[] {
  if (!Array.isArray(v) || !v.every((x) => typeof x === "string" && UUID.test(x))) throw new Invalid("Choose who to write to");
  const ids = [...new Set(v as string[])].filter((x) => x !== me);
  if (ids.length === 0) throw new Invalid("Choose who to write to");
  if (ids.length > STAFF_MESSAGE_MAX.members) throw new Invalid(`A group holds at most ${STAFF_MESSAGE_MAX.members} people`);
  return ids;
}

/** Each id is someone still working here. */
async function allWorking(tx: Tx, ids: string[]) {
  const found = await tx.select({ id: staff.id }).from(staff).where(and(inArray(staff.id, ids), stillWorking));
  if (found.length !== ids.length) throw new Invalid("Choose people who work here now");
}

/** Unread: messages from others after the reader last opened the conversation. */
const unreadOf = (me: string) => sql<number>`(
  select count(*) from app.messages m
   where m.conversation_id = ${conversations.id} and m.sender_id <> ${me}::uuid and m.sent_at > ${conversationMembers.lastReadAt})::int`;

/** Everyone who has been in these conversations, current first, then by name. */
async function peopleOf(tx: Tx, ids: string[]): Promise<Map<string, ConversationPerson[]>> {
  const out = new Map<string, ConversationPerson[]>();
  if (!ids.length) return out;
  const rows = await tx
    .select({ conversation: conversationMembers.conversationId, id: staff.id, name: staff.name, leftAt: conversationMembers.leftAt })
    .from(conversationMembers)
    .innerJoin(staff, eq(staff.id, conversationMembers.staffId))
    .where(inArray(conversationMembers.conversationId, ids))
    .orderBy(sql`${conversationMembers.leftAt} is not null`, asc(staff.name));
  for (const r of rows) {
    const list = out.get(r.conversation) ?? [];
    list.push({ id: r.id, name: r.name, current: r.leftAt === null });
    out.set(r.conversation, list);
  }
  return out;
}

/** The reader's conversations, newest message first. Their words are not read here. */
async function mine(tx: Tx, me: string, only?: string): Promise<ConversationSummary[]> {
  const rows = await tx
    .select({
      id: conversations.id,
      kind: conversations.kind,
      name: conversations.name,
      last: local(conversations.lastMessageAt),
      unread: unreadOf(me),
    })
    .from(conversationMembers)
    .innerJoin(conversations, eq(conversations.id, conversationMembers.conversationId))
    .where(and(eq(conversationMembers.staffId, me), isNull(conversationMembers.leftAt), only ? eq(conversations.id, only) : undefined))
    .orderBy(desc(sql`coalesce(${conversations.lastMessageAt}, ${conversations.createdAt})`))
    .limit(200);
  const people = await peopleOf(
    tx,
    rows.map((r) => r.id),
  );
  return rows.map((r) => ({
    id: r.id,
    kind: r.kind,
    name: r.name,
    others: (people.get(r.id) ?? []).filter((p) => p.current && p.id !== me),
    lastAt: split(r.last),
    unread: r.unread,
  }));
}

/** MSG-03: the reader's unread messages, for the sidebar and dock. */
export async function unreadMessages(tx: Tx, me: string): Promise<number> {
  const [n] = await tx
    .select({ n: sql<number>`coalesce(sum(${unreadOf(me)}), 0)::int` })
    .from(conversationMembers)
    .innerJoin(conversations, eq(conversations.id, conversationMembers.conversationId))
    .where(and(eq(conversationMembers.staffId, me), isNull(conversationMembers.leftAt)));
  return n?.n ?? 0;
}

export function messageRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);
  const signedIn = (c: Context<Env>) => c.var.userId ?? null;

  /** The reader's own membership: null when they are not in it now (or it is not theirs to see). */
  const membership = async (tx: Tx, id: string, me: string) => {
    const [m] = await tx
      .select({ kind: conversations.kind })
      .from(conversationMembers)
      .innerJoin(conversations, eq(conversations.id, conversationMembers.conversationId))
      .where(and(eq(conversationMembers.conversationId, id), eq(conversationMembers.staffId, me), isNull(conversationMembers.leftAt)));
    return m ?? null;
  };

  r.get("/conversations", async (c) => {
    const me = signedIn(c);
    if (!me) return fail(c, 403, "FORBIDDEN", "Sign in as a staff member to read messages");
    const body = await inTenant(c, async (tx): Promise<ConversationList> => {
      const items = await mine(tx, me);
      return { items, unread: items.reduce((n, x) => n + x.unread, 0) };
    });
    return c.json(body);
  });

  r.get("/conversations/unread", async (c) => {
    const me = signedIn(c);
    if (!me) return c.json({ unread: 0 });
    return c.json({ unread: await inTenant(c, (tx) => unreadMessages(tx, me)) });
  });

  // Who the reader can write to: everyone still working here but themselves.
  r.get("/conversations/people", async (c) => {
    const me = signedIn(c);
    const body = await inTenant(c, async (tx): Promise<MessagePeople> => {
      const rows = await tx
        .select({ id: staff.id, name: staff.name, title: staff.title })
        .from(staff)
        .where(and(stillWorking, me ? ne(staff.id, me) : undefined))
        .orderBy(asc(staff.name));
      return { people: rows };
    });
    return c.json(body);
  });

  // ?before=<message id> for older messages. Opening the newest marks it read and is audited (MSG-02).
  r.get("/conversations/:id", async (c) => {
    const me = signedIn(c);
    const id = c.req.param("id");
    if (!me || !UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const before = c.req.query("before");
    if (before !== undefined && !UUID.test(before)) throw new Invalid("Older messages start before a message ID");
    const body = await inTenant(c, async (tx): Promise<Conversation | null> => {
      const [summary] = await mine(tx, me, id);
      if (!summary) return null;
      const [cut] = before ? await tx.select({ at: messages.sentAt }).from(messages).where(and(eq(messages.id, before), eq(messages.conversationId, id))) : [];
      const rows = await tx
        .select({ m: messages, at: local(messages.sentAt), sender: staff.name, fresh: sql<boolean>`${messages.sentAt} > now() - make_interval(mins => ${MESSAGE_TAKE_BACK_MINUTES}::int)` })
        .from(messages)
        .innerJoin(staff, eq(staff.id, messages.senderId))
        .where(and(eq(messages.conversationId, id), cut ? lt(messages.sentAt, cut.at) : undefined))
        .orderBy(desc(messages.sentAt), desc(messages.id))
        .limit(MESSAGE_PAGE_SIZE + 1);
      const more = rows.length > MESSAGE_PAGE_SIZE;
      const list: Message[] = rows
        .slice(0, MESSAGE_PAGE_SIZE)
        .reverse()
        .map((x) => {
          const own = x.m.senderId === me;
          return { id: x.m.id, sender: { id: x.m.senderId, name: x.sender }, body: x.m.body, sentAt: split(x.at)!, mine: own, can: { remove: own && x.fresh } };
        });
      if (!before) {
        await tx
          .update(conversationMembers)
          .set({ lastReadAt: sql`now()` })
          .where(and(eq(conversationMembers.conversationId, id), eq(conversationMembers.staffId, me)));
        // The notice about this conversation is read too.
        await tx
          .update(notifications)
          .set({ readAt: sql`now()` })
          .where(and(eq(notifications.staffId, me), eq(notifications.kind, "message_received"), eq(notifications.entityId, id), isNull(notifications.readAt)));
      }
      await tx.insert(auditEvents).values(audit(c, "view", "conversation", id, null, { messages: list.length, older: before !== undefined }));
      const people = (await peopleOf(tx, [id])).get(id) ?? [];
      const group = summary.kind === "group";
      return { ...summary, unread: before ? summary.unread : 0, people, messages: list, more, can: { rename: group, add: true, leave: group, removePeople: group } };
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // One other person and no name: their one-to-one conversation, made the first time. Otherwise a named group.
  r.post("/conversations", async (c) => {
    const me = signedIn(c);
    if (!me) return fail(c, 403, "FORBIDDEN", "Sign in as a staff member to write to someone");
    const b = asBody(await c.req.json().catch(() => null));
    const ids = staffIds(b.staffIds, me);
    const named = typeof b.name === "string" && b.name.trim() !== "";
    const group = ids.length > 1 || named;
    const name = group ? requiredText(b.name, "Group name", 1, STAFF_MESSAGE_MAX.groupName) : null;
    const made = await inTenant(c, async (tx) => {
      await allWorking(tx, ids);
      if (!group) {
        const key = [me, ids[0]!].sort().join(":");
        const [found] = await tx.select({ id: conversations.id }).from(conversations).where(eq(conversations.directKey, key));
        if (found) {
          // They were taken out (inactive, then back): put the reader back in their own conversation.
          const [still] = await tx
            .select({ id: conversationMembers.id })
            .from(conversationMembers)
            .where(and(eq(conversationMembers.conversationId, found.id), eq(conversationMembers.staffId, me), isNull(conversationMembers.leftAt)));
          if (still) return { id: found.id, created: false };
          await tx
            .insert(conversationMembers)
            .values({ conversationId: found.id, staffId: me })
            .onConflictDoUpdate({ target: [conversationMembers.tenantId, conversationMembers.conversationId, conversationMembers.staffId], set: { leftAt: null } });
          await tx.insert(auditEvents).values(audit(c, "update", "conversation", found.id, null, { rejoined: true }));
          return { id: found.id, created: false };
        }
        const [row] = await tx.insert(conversations).values({ kind: "direct", directKey: key, createdBy: me }).onConflictDoNothing().returning({ id: conversations.id });
        if (!row) throw new Invalid("That conversation was just started. Open it from your messages");
        await tx.insert(conversationMembers).values([me, ids[0]!].map((staffId) => ({ conversationId: row.id, staffId })));
        await tx.insert(auditEvents).values(audit(c, "create", "conversation", row.id, null, { kind: "direct" }));
        return { id: row.id, created: true };
      }
      const [row] = await tx.insert(conversations).values({ kind: "group", name, createdBy: me }).returning({ id: conversations.id });
      await tx.insert(conversationMembers).values([me, ...ids].map((staffId) => ({ conversationId: row!.id, staffId })));
      await tx.insert(auditEvents).values(audit(c, "create", "conversation", row!.id, null, { kind: "group", people: ids.length + 1 }));
      return { id: row!.id, created: true };
    });
    return c.json({ id: made.id }, made.created ? 201 : 200);
  });

  // MSG-01, MSG-02: write. The others are told that a message came, once until they open it; never the words.
  r.post("/conversations/:id/messages", async (c) => {
    const me = signedIn(c);
    const id = c.req.param("id");
    if (!me || !UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const text = requiredText(asBody(await c.req.json().catch(() => null)).body, "Message", 1, STAFF_MESSAGE_MAX.body);
    const sent = await inTenant(c, async (tx): Promise<Message | null> => {
      if (!(await membership(tx, id, me))) return null;
      const [row] = await tx.insert(messages).values({ conversationId: id, senderId: me, body: text }).returning({ id: messages.id });
      await tx.update(conversations).set({ lastMessageAt: sql`now()` }).where(eq(conversations.id, id));
      await tx
        .update(conversationMembers)
        .set({ lastReadAt: sql`now()` })
        .where(and(eq(conversationMembers.conversationId, id), eq(conversationMembers.staffId, me)));
      const others = await tx
        .select({ id: conversationMembers.staffId, read: sql<string>`extract(epoch from ${conversationMembers.lastReadAt})::bigint::text` })
        .from(conversationMembers)
        .innerJoin(staff, eq(staff.id, conversationMembers.staffId))
        .where(and(eq(conversationMembers.conversationId, id), ne(conversationMembers.staffId, me), isNull(conversationMembers.leftAt), stillWorking));
      if (others.length) {
        await tx
          .insert(notifications)
          .values(others.map((o) => ({ staffId: o.id, kind: "message_received" as const, entityId: id, dedupeKey: `message:${id}:${o.id}:${o.read}` })))
          .onConflictDoNothing();
      }
      await tx.insert(auditEvents).values(audit(c, "create", "message", row!.id, null, { conversation: id }));
      const [out] = await tx
        .select({ at: local(messages.sentAt), sender: staff.name })
        .from(messages)
        .innerJoin(staff, eq(staff.id, messages.senderId))
        .where(eq(messages.id, row!.id));
      return { id: row!.id, sender: { id: me, name: out!.sender }, body: text, sentAt: split(out!.at)!, mine: true, can: { remove: true } };
    });
    return sent ? c.json(sent, 201) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // MSG-03: the sender takes a message back within 5 minutes; after that it stays.
  r.delete("/conversations/:id/messages/:messageId", async (c) => {
    const me = signedIn(c);
    const { id, messageId } = c.req.param();
    if (!me || !UUID.test(id) || !UUID.test(messageId)) return fail(c, 404, "NOT_FOUND", NO_MESSAGE);
    const done = await inTenant(c, async (tx) => {
      const [m] = await tx
        .select({ sender: messages.senderId, fresh: sql<boolean>`${messages.sentAt} > now() - make_interval(mins => ${MESSAGE_TAKE_BACK_MINUTES}::int)` })
        .from(messages)
        .where(and(eq(messages.id, messageId), eq(messages.conversationId, id)));
      if (!m) return "missing" as const;
      if (m.sender !== me) return "not_yours" as const;
      if (!m.fresh) return "too_late" as const;
      await tx.delete(messages).where(eq(messages.id, messageId));
      await tx.insert(auditEvents).values(audit(c, "update", "message", messageId, null, { conversation: id, removed: true }));
      return "done" as const;
    });
    if (done === "missing") return fail(c, 404, "NOT_FOUND", NO_MESSAGE);
    if (done === "not_yours") return fail(c, 403, "FORBIDDEN", "Only the person who sent a message takes it back");
    if (done === "too_late") return fail(c, 409, "CONFLICT", `A message can be taken back for ${MESSAGE_TAKE_BACK_MINUTES} minutes after it is sent`);
    return c.body(null, 204);
  });

  // A group's members rename it, take people out and leave it. One to one has none of these.
  const groupOnly = async (tx: Tx, id: string, me: string) => {
    const m = await membership(tx, id, me);
    if (!m) return null;
    if (m.kind !== "group") throw new Invalid("A conversation between two people has no name, and no one leaves it or is taken out. Add people to start a group");
    return m;
  };

  r.patch("/conversations/:id", async (c) => {
    const me = signedIn(c);
    const id = c.req.param("id");
    if (!me || !UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const name = requiredText(asBody(await c.req.json().catch(() => null)).name, "Group name", 1, STAFF_MESSAGE_MAX.groupName);
    const ok = await inTenant(c, async (tx) => {
      if (!(await groupOnly(tx, id, me))) return false;
      await tx.update(conversations).set({ name }).where(eq(conversations.id, id));
      await tx.insert(auditEvents).values(audit(c, "update", "conversation", id, null, { fields: ["name"] }));
      return true;
    });
    return ok ? c.body(null, 204) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // A group: more people, who read the whole history; someone who left before comes back in.
  // One to one (D-136): a new group of both people and the ones added, with a name; it reads
  // none of the one-to-one's messages, which stays as it was. 201 with the new group's id.
  r.post("/conversations/:id/people", async (c) => {
    const me = signedIn(c);
    const id = c.req.param("id");
    if (!me || !UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const b = asBody(await c.req.json().catch(() => null));
    const ids = staffIds(b.staffIds, me);
    const ok = await inTenant(c, async (tx): Promise<false | true | { id: string }> => {
      const m = await membership(tx, id, me);
      if (!m) return false;
      if (m.kind === "direct") {
        const name = requiredText(b.name, "Group name", 1, STAFF_MESSAGE_MAX.groupName);
        const [pair] = await tx.select({ key: conversations.directKey }).from(conversations).where(eq(conversations.id, id));
        const other = (pair?.key ?? "").split(":").find((x) => x !== me);
        const everyone = [...new Set([...(other ? [other] : []), ...ids])];
        if (everyone.length + 1 > STAFF_MESSAGE_MAX.members) throw new Invalid(`A group holds at most ${STAFF_MESSAGE_MAX.members} people`);
        await allWorking(tx, everyone);
        const [row] = await tx.insert(conversations).values({ kind: "group", name, createdBy: me }).returning({ id: conversations.id });
        await tx.insert(conversationMembers).values([me, ...everyone].map((staffId) => ({ conversationId: row!.id, staffId })));
        await tx.insert(auditEvents).values(audit(c, "create", "conversation", row!.id, null, { kind: "group", people: everyone.length + 1, from: id }));
        return { id: row!.id };
      }
      await allWorking(tx, ids);
      const [n] = await tx
        .select({ n: sql<number>`count(*)::int` })
        .from(conversationMembers)
        .where(and(eq(conversationMembers.conversationId, id), isNull(conversationMembers.leftAt), notInArray(conversationMembers.staffId, ids)));
      if (n!.n + ids.length > STAFF_MESSAGE_MAX.members) throw new Invalid(`A group holds at most ${STAFF_MESSAGE_MAX.members} people`);
      await tx
        .insert(conversationMembers)
        .values(ids.map((staffId) => ({ conversationId: id, staffId })))
        .onConflictDoUpdate({
          target: [conversationMembers.tenantId, conversationMembers.conversationId, conversationMembers.staffId],
          set: { leftAt: null, joinedAt: sql`case when ${conversationMembers.leftAt} is null then ${conversationMembers.joinedAt} else now() end` },
        });
      await tx.insert(auditEvents).values(audit(c, "update", "conversation", id, null, { added: ids.length }));
      return true;
    });
    if (!ok) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    return ok === true ? c.body(null, 204) : c.json(ok, 201);
  });

  // A group's member takes someone else out. They no longer read it; what they wrote stays,
  // and anyone in the group may add them back. Taking oneself out is Leave.
  r.delete("/conversations/:id/people/:staffId", async (c) => {
    const me = signedIn(c);
    const { id, staffId } = c.req.param();
    if (!me || !UUID.test(id) || !UUID.test(staffId)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    if (staffId === me) throw new Invalid("To take yourself out, leave the group");
    const done = await inTenant(c, async (tx) => {
      if (!(await groupOnly(tx, id, me))) return "missing" as const;
      const out = await tx
        .update(conversationMembers)
        .set({ leftAt: sql`now()` })
        .where(and(eq(conversationMembers.conversationId, id), eq(conversationMembers.staffId, staffId), isNull(conversationMembers.leftAt)))
        .returning({ id: conversationMembers.staffId });
      if (!out.length) return "not_in" as const;
      await tx.insert(auditEvents).values(audit(c, "update", "conversation", id, null, { removed: 1 }));
      return "done" as const;
    });
    if (done === "missing") return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    if (done === "not_in") return fail(c, 404, "NOT_FOUND", "That person is not in this group");
    return c.body(null, 204);
  });

  r.post("/conversations/:id/leave", async (c) => {
    const me = signedIn(c);
    const id = c.req.param("id");
    if (!me || !UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const ok = await inTenant(c, async (tx) => {
      if (!(await groupOnly(tx, id, me))) return false;
      await tx
        .update(conversationMembers)
        .set({ leftAt: sql`now()` })
        .where(and(eq(conversationMembers.conversationId, id), eq(conversationMembers.staffId, me)));
      await tx.insert(auditEvents).values(audit(c, "update", "conversation", id, null, { left: true }));
      return true;
    });
    return ok ? c.body(null, 204) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  return r;
}
