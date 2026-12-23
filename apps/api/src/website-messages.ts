// WEB-16: messages visitors send from the agency website's contact page, read
// in the staff app's Messages by the people who answer referrals. A visitor
// could type anything, so the words stay here: the email to the agency says
// only that a message came in, and the log keeps which message, never its words.
import { Hono, type Context } from "hono";
import { asc, desc, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { auditEvents, staff, websiteMessages, withTenant, type Db, type Tx } from "@tendline/db";
import { MESSAGE_MAX, MESSAGE_TOPICS, MESSAGE_VIEWS, type PublicMessageInput, type WebsiteMessageList } from "@tendline/contracts";
import { audit } from "./audit.ts";
import { allPage } from "./all-page.ts";
import { fail, UUID, zoneOf, type Env } from "./http.ts";
import { Invalid } from "./parse.ts";

const NONE = "There is no such message";
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
/** The most one view shows. Done ones past that are still kept; the newest show first. */
const LIST_MAX = 200;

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

  r.get("/website-messages", async (c) => {
    const view = MESSAGE_VIEWS.find((v) => v === c.req.query("view")) ?? "open";
    const body = await inTenant(c, async (tx): Promise<WebsiteMessageList> => {
      const [n] = await tx
        .select({ open: sql<number>`(count(*) filter (where ${websiteMessages.doneAt} is null))::int`, done: sql<number>`(count(*) filter (where ${websiteMessages.doneAt} is not null))::int`, all: sql<number>`count(*)::int` })
        .from(websiteMessages);
      const { page, limit, offset } = allPage(c, view, n?.all ?? 0, LIST_MAX);
      const rows = await tx
        .select({ m: websiteMessages, doneBy: staff.name })
        .from(websiteMessages)
        .leftJoin(staff, eq(staff.id, websiteMessages.doneBy))
        .where(view === "all" ? undefined : view === "open" ? isNull(websiteMessages.doneAt) : isNotNull(websiteMessages.doneAt))
        .orderBy(view === "open" ? asc(websiteMessages.receivedAt) : desc(view === "all" ? websiteMessages.receivedAt : websiteMessages.doneAt))
        .limit(limit)
        .offset(offset);
      // Reading the messages is kept in the log: once a view, with how many were shown.
      await tx.insert(auditEvents).values(audit(c, "view", "website_message", null, null, { view, count: rows.length }));
      return {
        counts: { open: n?.open ?? 0, done: n?.done ?? 0, all: n?.all ?? 0 },
        page,
        items: rows.map(({ m, doneBy }) => ({
          id: m.id,
          name: m.name,
          email: m.email,
          phone: m.phone,
          topic: m.topic,
          body: m.body,
          lang: m.lang,
          receivedAt: m.receivedAt.toISOString(),
          doneAt: m.doneAt?.toISOString() ?? null,
          doneBy,
        })),
      };
    });
    return c.json(body);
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
