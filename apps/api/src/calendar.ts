// CONTENT-09: the company calendar. One month at a time: the agency's holidays
// (Settings: Holidays) and the events the office adds, each for some roles or
// everyone. Row-level security keeps an event from people it is not for; the
// portal never reads it. An event names no client. Who is off (PTO-04) joins
// it: approved time off in the month, names and days only.
import { Hono, type Context } from "hono";
import { and, asc, eq, gte, isNull, lt, sql } from "drizzle-orm";
import { auditEvents, companyEvents, holidays, withTenant, type Db, type Tx } from "@tendline/db";
import { STAFF_ROLES, type CompanyCalendar, type CompanyEvent, type CompanyEventInput, type StaffRole } from "@tendline/contracts";
import { canAll } from "./access.ts";
import { audit, changedFields } from "./audit.ts";
import { type Env, fail, UUID, zoneOf } from "./http.ts";
import { Invalid, isoDate } from "./parse.ts";
import { addDays } from "./time.ts";
import { whoIsOff } from "./time-off.ts";

const NOT_FOUND = "No event with that ID";
const MONTH = /^(\d{4})-(0[1-9]|1[0-2])$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

function text(v: unknown, label: string, max: number, required: boolean): string | null {
  if (v === undefined || v === null || (typeof v === "string" && v.trim() === "")) {
    if (required) throw new Invalid(`${label} is required`);
    return null;
  }
  if (typeof v !== "string") throw new Invalid(`${label} must be text`);
  const t = v.trim();
  if (t.length > max) throw new Invalid(`${label} must be ${max} characters or fewer`);
  return t;
}

function clock(v: unknown, label: string): string | null {
  if (v === undefined || v === null || v === "") return null;
  if (typeof v !== "string" || !TIME.test(v)) throw new Invalid(`${label} must be a time like 09:30`);
  return v;
}

/** An event as typed in the dialog. */
export function parseCompanyEvent(raw: unknown): CompanyEventInput {
  if (!raw || typeof raw !== "object") throw new Invalid("Send the event as JSON");
  const b = raw as Record<string, unknown>;
  const startsAt = clock(b.startsAt, "Start time");
  const endsAt = clock(b.endsAt, "End time");
  if (endsAt && !startsAt) throw new Invalid("Give a start time with the end time");
  if (startsAt && endsAt && endsAt <= startsAt) throw new Invalid("The end time must be after the start time");
  const roles = b.forRoles ?? [];
  if (!Array.isArray(roles) || roles.some((r) => !(STAFF_ROLES as readonly unknown[]).includes(r))) throw new Invalid("Choose who the event is for from the staff roles");
  return {
    title: text(b.title, "Title", 120, true)!,
    titleEs: text(b.titleEs, "Spanish title", 120, false),
    place: text(b.place, "Place", 200, false),
    placeEs: text(b.placeEs, "Spanish place", 200, false),
    day: isoDate(b.day, "Day"),
    startsAt,
    endsAt,
    forRoles: STAFF_ROLES.filter((r) => roles.includes(r)),
  };
}

const hhmm = (t: string | null) => (t ? t.slice(0, 5) : null);
const eventOut = (e: typeof companyEvents.$inferSelect): CompanyEvent => ({
  id: e.id,
  title: e.title,
  titleEs: e.titleEs,
  place: e.place,
  placeEs: e.placeEs,
  day: e.day,
  startsAt: hhmm(e.startsAt),
  endsAt: hhmm(e.endsAt),
  forRoles: e.forRoles as StaffRole[],
});

/** The first day of the month and of the next, YYYY-MM-DD. */
function bounds(month: string): [string, string] {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const next = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
  return [`${month}-01`, `${next}-01`];
}

export function calendarRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);
  const canEdit = (c: Context<Env>) => canAll(c.var.roles, "company_calendar", "write");

  r.get("/calendar", async (c) => {
    const asked = c.req.query("month") ?? "";
    const out = await inTenant(c, async (tx): Promise<CompanyCalendar> => {
      const [t] = await tx.execute<{ today: string }>(sql`select current_date::text as today`);
      const today = t!.today;
      const month = MONTH.test(asked) ? asked : today.slice(0, 7);
      const [from, to] = bounds(month);
      const days = await tx
        .select({ day: holidays.day, name: holidays.name })
        .from(holidays)
        .where(and(gte(holidays.day, from), lt(holidays.day, to)))
        .orderBy(asc(holidays.day));
      const events = await tx
        .select()
        .from(companyEvents)
        .where(and(isNull(companyEvents.archivedAt), gte(companyEvents.day, from), lt(companyEvents.day, to)))
        .orderBy(asc(companyEvents.day), sql`${companyEvents.startsAt} asc nulls first`, asc(companyEvents.title));
      // PTO-04: names and days only; never the kind or the note.
      const off = await whoIsOff(tx, from, addDays(to, -1));
      return { month, today, holidays: days, events: events.map(eventOut), off, canEdit: canEdit(c) };
    });
    return c.json(out);
  });

  r.post("/calendar/events", async (c) => {
    const input = parseCompanyEvent(await c.req.json().catch(() => null));
    const created = await inTenant(c, async (tx) => {
      const [row] = await tx.insert(companyEvents).values({ ...input, createdBy: c.var.userId, updatedBy: c.var.userId }).returning();
      await tx.insert(auditEvents).values(audit(c, "create", "company_event", row!.id, null));
      return eventOut(row!);
    });
    return c.json(created, 201);
  });

  r.put("/calendar/events/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const input = parseCompanyEvent(await c.req.json().catch(() => null));
    const saved = await inTenant(c, async (tx) => {
      const [was] = await tx.select().from(companyEvents).where(and(eq(companyEvents.id, id), isNull(companyEvents.archivedAt)));
      if (!was) return null;
      const fields = changedFields(eventOut(was), input);
      const [row] = await tx.update(companyEvents).set({ ...input, updatedAt: new Date(), updatedBy: c.var.userId }).where(eq(companyEvents.id, id)).returning();
      if (fields.length) await tx.insert(auditEvents).values(audit(c, "update", "company_event", id, null, { fields }));
      return eventOut(row!);
    });
    return saved ? c.json(saved) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  r.post("/calendar/events/:id/archive", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const done = await inTenant(c, async (tx) => {
      const [row] = await tx
        .update(companyEvents)
        .set({ archivedAt: new Date(), updatedAt: new Date(), updatedBy: c.var.userId })
        .where(and(eq(companyEvents.id, id), isNull(companyEvents.archivedAt)))
        .returning({ id: companyEvents.id });
      if (row) await tx.insert(auditEvents).values(audit(c, "update", "company_event", id, null, { archived: true }));
      return Boolean(row);
    });
    return done ? c.body(null, 204) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  return r;
}
