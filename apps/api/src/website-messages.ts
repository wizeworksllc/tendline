// WEB-16: messages visitors send from the agency website's contact page, read
// in the staff app's Messages by the people who answer referrals. A visitor
// could type anything, so the words stay here: the email to the agency says
// only that a message came in, and the log keeps which message, never its words.
import { Hono, type Context } from "hono";
import { and, asc, desc, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { auditEvents, staff, websiteMessages, withTenant, type Db, type Tx } from "@tendline/db";
import {
  MESSAGE_LATE_DAYS,
  MESSAGE_LIST_QUERY,
  MESSAGE_MAX,
  MESSAGE_SORTS,
  MESSAGE_TOPICS,
  MESSAGE_VIEWS,
  listPage,
  listSize,
  listSort,
  messageSortStart,
  type MessageListQuery,
  type PublicMessageInput,
  type WebsiteMessage,
  type WebsiteMessageList,
} from "@tendline/contracts";
import { audit } from "./audit.ts";
import { fail, UUID, zoneOf, type Env } from "./http.ts";
import { Invalid } from "./parse.ts";
import { local, split } from "./time.ts";

const NONE = "There is no such message";
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
/** The most the alert counts. */
const LATE_MAX = 100;

/** Whole days since it came. */
const waited = sql<number>`floor(extract(epoch from now() - ${websiteMessages.receivedAt}) / 86400)::int`;
const messagesQuery = (tx: Tx) =>
  tx
    .select({ m: websiteMessages, received: local(websiteMessages.receivedAt), done: local(websiteMessages.doneAt), waited, doneBy: staff.name })
    .from(websiteMessages)
    .leftJoin(staff, eq(staff.id, websiteMessages.doneBy));
const messageOut = ({ m, received, done, waited: days, doneBy }: Awaited<ReturnType<typeof messagesQuery>>[number]): WebsiteMessage => ({
  id: m.id,
  name: m.name,
  email: m.email,
  phone: m.phone,
  topic: m.topic,
  body: m.body,
  lang: m.lang,
  receivedAt: split(received)!,
  waitedDays: m.doneAt ? null : days,
  doneAt: split(done),
  doneBy,
});

const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");

function field(raw: Record<string, unknown>, name: keyof typeof MESSAGE_MAX, label: string): string | null {
  const v = text(raw[name]);
  if (!v) return null;
  if (v.length > MESSAGE_MAX[name]) throw new Invalid(`Shorten ${label} to ${MESSAGE_MAX[name]} characters`);
  return v;
}

/** WEB-16: the contact form. Refuses an answer missing or too long; the robot field is checked before this. */
export function parsePublicMessage(raw: Record<string, unknown>): PublicMessageInput {
  const name = field(raw, "name", "your name");
  if (!name) throw new Invalid("Enter your name");
  const email = field(raw, "email", "your email")?.toLowerCase() ?? null;
  if (email && !EMAIL.test(email)) throw new Invalid("Enter an email address, such as name@example.com");
  const phone = field(raw, "phone", "your phone number");
  if (!email && !phone) throw new Invalid("Enter an email address or a phone number, so we can answer");
  const topic = MESSAGE_TOPICS.find((t) => t === raw.topic);
  if (!topic) throw new Invalid(`Choose what it is about: ${MESSAGE_TOPICS.join(", ")}`);
  const body = field(raw, "body", "your message");
  if (!body) throw new Invalid("Enter your message");
  const key = text(raw.key) || undefined;
  if (key && !UUID.test(key)) throw new Invalid("Send the form again");
  return { name, email, phone, topic, body, lang: raw.lang === "es" ? "es" : "en", ...(key ? { key } : {}) };
}

/** Saves a message from the website. Null when the same form was sent before: nothing new is kept. */
export async function insertMessage(tx: Tx, c: Context<Env>, input: PublicMessageInput): Promise<string | null> {
  const [row] = await tx
    .insert(websiteMessages)
    .values({ key: input.key ?? null, name: input.name, email: input.email, phone: input.phone, topic: input.topic, body: input.body, lang: input.lang })
    .onConflictDoNothing()
    .returning({ id: websiteMessages.id });
  if (!row) return null;
  await tx.insert(auditEvents).values(audit(c, "create", "website_message", row.id, null, { source: "website", topic: input.topic }));
  return row.id;
}

export function websiteMessageRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);

  // ?view=open|done|all  ?topic=  ?sort=  ?size=  ?page=  D-160: `late` is what the page's alert shows, whatever the filters.
  const list = async (c: Context<Env>, f: MessageListQuery & { q?: string | undefined }) => {
    const view = MESSAGE_VIEWS.find((v) => v === f.view) ?? "open";
    const topic = MESSAGE_TOPICS.find((x) => x === f.topic);
    const words = (f.q ?? "").toLocaleLowerCase().split(/\s+/).filter(Boolean);
    const body = await inTenant(c, async (tx): Promise<WebsiteMessageList> => {
      const [n] = await tx
        .select({ open: sql<number>`(count(*) filter (where ${websiteMessages.doneAt} is null))::int`, done: sql<number>`(count(*) filter (where ${websiteMessages.doneAt} is not null))::int`, all: sql<number>`count(*)::int` })
        .from(websiteMessages);
      const where = and(
        view === "all" ? undefined : view === "open" ? isNull(websiteMessages.doneAt) : isNotNull(websiteMessages.doneAt),
        topic && eq(websiteMessages.topic, topic),
        ...words.map((w) => sql`strpos(lower(concat_ws(' ', ${websiteMessages.name}, ${websiteMessages.email}, ${websiteMessages.phone}, ${websiteMessages.body})), ${w}) > 0`),
      );
      const total = await tx.$count(websiteMessages, where);
      const size = listSize(f.size);
      const page = Math.min(listPage(f.page), Math.max(1, Math.ceil(total / size)));
      const sort = listSort(f.sort, MESSAGE_SORTS, messageSortStart(view));
      const by = { name: sql`lower(${websiteMessages.name})`, about: websiteMessages.topic, received: websiteMessages.receivedAt, status: sql`${websiteMessages.doneAt} is not null` }[sort.key];
      const rows = await messagesQuery(tx)
        .where(where)
        .orderBy(sort.down ? desc(by) : asc(by), desc(websiteMessages.receivedAt), asc(websiteMessages.id))
        .limit(size)
        .offset((page - 1) * size);
      const late = await tx
        .select({ id: websiteMessages.id, name: websiteMessages.name, topic: websiteMessages.topic, waitedDays: waited })
        .from(websiteMessages)
        .where(and(isNull(websiteMessages.doneAt), sql`${waited} >= ${MESSAGE_LATE_DAYS}`))
        .orderBy(asc(websiteMessages.receivedAt))
        .limit(LATE_MAX);
      // Reading the messages is kept in the log: once a view, with how many were shown.
      await tx.insert(auditEvents).values(audit(c, "view", "website_message", null, null, { view, count: rows.length }));
      return { counts: { open: n?.open ?? 0, done: n?.done ?? 0, all: n?.all ?? 0 }, total, page, items: rows.map(messageOut), late };
    });
    return c.json(body);
  };
  r.get("/website-messages", (c) => list(c, Object.fromEntries(MESSAGE_LIST_QUERY.map((k) => [k, c.req.query(k)]))));
  // The words typed in the search bar go in the body: a name in a URL can be PHI.
  r.post("/website-messages/search", async (c) => {
    const raw: unknown = await c.req.json().catch(() => null);
    if (typeof raw !== "object" || raw === null) return fail(c, 400, "VALIDATION", "Send a JSON object");
    const b = raw as Record<string, unknown>;
    return list(c, Object.fromEntries([...MESSAGE_LIST_QUERY, "q" as const].map((k) => [k, typeof b[k] === "string" ? b[k] : undefined])));
  });

  r.get("/website-messages/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NONE);
    const found = await inTenant(c, async (tx) => {
      const [row] = await messagesQuery(tx).where(eq(websiteMessages.id, id));
      if (row) await tx.insert(auditEvents).values(audit(c, "view", "website_message", id, null, {}));
      return row ? messageOut(row) : null;
    });
    return found ? c.json(found) : fail(c, 404, "NOT_FOUND", NONE);
  });

  // { done: true } marks it answered; { done: false } puts it back with the waiting ones.
  r.patch("/website-messages/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NONE);
    const raw = (await c.req.json().catch(() => null)) as { done?: unknown } | null;
    if (typeof raw?.done !== "boolean") throw new Invalid("Send done as true or false");
    const done = raw.done;
    const found = await inTenant(c, async (tx) => {
      const [row] = await tx
        .update(websiteMessages)
        .set(done ? { doneAt: new Date(), doneBy: c.var.userId } : { doneAt: null, doneBy: null })
        .where(eq(websiteMessages.id, id))
        .returning({ id: websiteMessages.id });
      if (!row) return false;
      await tx.insert(auditEvents).values(audit(c, "update", "website_message", id, null, { done }));
      return true;
    });
    return found ? c.body(null, 204) : fail(c, 404, "NOT_FOUND", NONE);
  });

  r.delete("/website-messages/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NONE);
    const found = await inTenant(c, async (tx) => {
      const gone = await tx.delete(websiteMessages).where(eq(websiteMessages.id, id)).returning({ id: websiteMessages.id });
      if (!gone[0]) return false;
      await tx.insert(auditEvents).values(audit(c, "update", "website_message", id, null, { removed: true }));
      return true;
    });
    return found ? c.body(null, 204) : fail(c, 404, "NOT_FOUND", NONE);
  });

  return r;
}
