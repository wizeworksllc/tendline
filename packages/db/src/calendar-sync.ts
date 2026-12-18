// CAL-02 to CAL-04 (D-86): keeping a person's own calendar up to date with
// their own work, one way only. Used by the worker's calendar pass and by the
// API (the first sync after connecting, and disconnecting).
//
// A sync runs in three steps so no provider call happens inside a database
// transaction: hold the connection and read what the calendar should hold,
// call the provider for what was added, changed or removed, then save the
// links. Each step runs in the agency's scope with no person: every query
// below names the person itself, and reads times and IDs only.
//
// CAL-04: an event is built from a kind title, start and end, and a link by ID.
// No client field is ever selected here, so none can reach a provider. Company
// events carry their own title and place: they hold no client data.
import { createHash } from "node:crypto";
import { and, eq, inArray, sql } from "drizzle-orm";
import { CalendarRefused, type CalendarAdapter, type CalendarEvent } from "@tendline/adapter-calendar";
import { CALENDAR_LINKS, CALENDAR_WINDOW, type CalendarApp, type CalendarProblem, type CalendarSourceKind } from "@tendline/contracts";
import type { Db, Tx } from "./client.ts";
import { calendarConnections, calendarEventLinks } from "./schema.ts";
import { withTenant } from "./tenant.ts";
import { domainsOf } from "./placement.ts";
import { getPublicBranding } from "./branding.ts";

type Lang = "en" | "es";

/** What the caller knows that the database does not: the words for each kind, and the apps' addresses. */
export interface CalendarEventMaker {
  /** "Visit" / "Visita". */
  title: (kind: CalendarSourceKind, lang: Lang) => string;
  /** The app's address, such as https://app.agency.example; null when the agency has none for that app. */
  origin: (app: CalendarApp) => string | null;
  /** The language when the person has not chosen one: the agency's. */
  fallbackLanguage: Lang;
}

/** One item the calendar should hold. Times as the database gives them. */
interface Item {
  kind: CalendarSourceKind;
  id: string;
  allDay: boolean;
  /** Timed: ISO moments. All day: YYYY-MM-DD, the end the day after the last. */
  start: string;
  end: string;
  endsAt: string;
  title: { en: string; es: string | null } | null;
  place: { en: string; es: string | null } | null;
}

const HOLD_MINUTES = 5;

/** The link for one item: the app's address and the item's path, by ID only. */
export function calendarLink(origin: string, app: CalendarApp, kind: CalendarSourceKind, id: string): string {
  return `${origin.replace(/\/$/, "")}${CALENDAR_LINKS[app][kind].replace(":id", id)}`;
}

/** CAL-04: the event for one item, in the person's language. */
export function calendarEvent(item: Item, ctx: { lang: Lang; timeZone: string; link: string; title: CalendarEventMaker["title"] }): CalendarEvent {
  const local = (t: { en: string; es: string | null } | null) => (t ? (ctx.lang === "es" && t.es) || t.en : null);
  return {
    title: local(item.title) ?? ctx.title(item.kind, ctx.lang),
    allDay: item.allDay,
    start: item.start,
    end: item.end,
    timeZone: ctx.timeZone,
    place: local(item.place),
    link: ctx.link,
  };
}

/** The hash a link keeps: the same event gives the same hash, so only changes reach the provider. */
export const calendarFingerprint = (event: CalendarEvent) => createHash("sha256").update(JSON.stringify(event)).digest("hex");

const iso = (v: unknown) => (v instanceof Date ? v : new Date(String(v))).toISOString();

/**
 * CAL-03: what a person's calendar should hold, 7 days back to 60 ahead on
 * the agency's day: their visits and facility sessions not cancelled, the
 * supervision they led or were in, their approved time off, and the company
 * events meant for their roles.
 */
export async function calendarItems(tx: Tx, staffId: string): Promise<Item[]> {
  const window = sql`(current_date - ${CALENDAR_WINDOW.daysBack}::int)`;
  const until = sql`(current_date + ${CALENDAR_WINDOW.daysAhead}::int)`;
  const timed = async (kind: "visit" | "facility_session", table: "visits" | "facility_sessions") => {
    const rows = await tx.execute<{ id: string; s: string; e: string }>(sql`
      select id, scheduled_start as s, scheduled_end as e from ${sql.raw(`app.${table}`)}
       where staff_id = ${staffId} and status <> 'cancelled'
         and scheduled_end >= ${window}::timestamptz and scheduled_start < (${until} + 1)::timestamptz`);
    return rows.map((r): Item => ({ kind, id: r.id, allDay: false, start: iso(r.s), end: iso(r.e), endsAt: iso(r.e), title: null, place: null }));
  };
  const supervision = await tx.execute<{ id: string; day: string; next: string; ends: string }>(sql`
    select s.id, s.day::text as day, (s.day + 1)::text as next, (s.day + 1)::timestamptz as ends from app.supervisions s
     where s.day between ${window} and ${until}
       and (s.supervisor_id = ${staffId} or exists (select 1 from app.supervision_people p where p.supervision_id = s.id and p.staff_id = ${staffId}))`);
  const off = await tx.execute<{ id: string; first: string; next: string; s: string | null; e: string | null; ends: string }>(sql`
    select id, first_day::text as first, (last_day + 1)::text as next,
           case when part_start is null then null else (first_day + part_start) at time zone current_setting('TimeZone') end as s,
           case when part_end is null then null else (first_day + part_end) at time zone current_setting('TimeZone') end as e,
           coalesce((first_day + part_end) at time zone current_setting('TimeZone'), (last_day + 1)::timestamptz) as ends
      from app.time_off
     where staff_id = ${staffId} and status = 'approved' and last_day >= ${window} and first_day <= ${until}`);
  const events = await tx.execute<{ id: string; title: string; title_es: string | null; place: string | null; place_es: string | null; day: string; next: string; s: string | null; e: string | null; ends: string }>(sql`
    select c.id, c.title, c.title_es, c.place, c.place_es, c.day::text as day, (c.day + 1)::text as next,
           case when c.starts_at is null then null else (c.day + c.starts_at) at time zone current_setting('TimeZone') end as s,
           case when c.starts_at is null then null else coalesce(c.day + c.ends_at, c.day + c.starts_at + interval '1 hour') at time zone current_setting('TimeZone') end as e,
           case when c.starts_at is null then (c.day + 1)::timestamptz else coalesce(c.day + c.ends_at, c.day + c.starts_at + interval '1 hour') at time zone current_setting('TimeZone') end as ends
      from app.company_events c, app.staff p
     where p.id = ${staffId} and c.archived_at is null and c.day between ${window} and ${until}
       and (c.for_roles = '{}' or c.for_roles && p.roles)`);
  return [
    ...(await timed("visit", "visits")),
    ...(await timed("facility_session", "facility_sessions")),
    ...supervision.map((r): Item => ({ kind: "supervision", id: r.id, allDay: true, start: r.day, end: r.next, endsAt: iso(r.ends), title: null, place: null })),
    ...off.map((r): Item =>
      r.s && r.e
        ? { kind: "time_off", id: r.id, allDay: false, start: iso(r.s), end: iso(r.e), endsAt: iso(r.ends), title: null, place: null }
        : { kind: "time_off", id: r.id, allDay: true, start: r.first, end: r.next, endsAt: iso(r.ends), title: null, place: null },
    ),
    ...events.map((r): Item => ({
      kind: "company_event",
      id: r.id,
      allDay: r.s === null,
      start: r.s ? iso(r.s) : r.day,
      end: r.e ? iso(r.e) : r.next,
      endsAt: iso(r.ends),
      title: { en: r.title, es: r.title_es },
      place: r.place ? { en: r.place, es: r.place_es } : null,
    })),
  ];
}

/** Hold a connection for one sync or removal; null when another run holds it, or it is gone. */
async function hold(tx: Tx, id: string) {
  const [row] = await tx
    .update(calendarConnections)
    .set({ busyUntil: sql`now() + ${`${HOLD_MINUTES} minutes`}::interval` })
    .where(and(eq(calendarConnections.id, id), sql`(${calendarConnections.busyUntil} is null or ${calendarConnections.busyUntil} < now())`))
    .returning();
  return row ?? null;
}

const release = (tx: Tx, id: string) => tx.update(calendarConnections).set({ busyUntil: null }).where(eq(calendarConnections.id, id));

export type CalendarSyncResult = { state: "synced"; added: number; changed: number; removed: number } | { state: "needs_attention"; problem: CalendarProblem } | { state: "busy" };

/**
 * CAL-03: bring one connection up to date. Only adds, changes and removals
 * call the provider. A refusal stops this person's sync, marks the connection
 * "needs attention" with the reason, and keeps what was done; the next pass
 * tries again. It never throws for a provider's answer, so nothing in
 * Tendline waits on a calendar.
 */
export async function syncCalendarConnection(db: Db, tenantId: string, connectionId: string, adapter: CalendarAdapter, maker: CalendarEventMaker): Promise<CalendarSyncResult> {
  const plan = await withTenant(db, { tenantId }, async (tx) => {
    const conn = await hold(tx, connectionId);
    if (!conn || conn.state === "removing") {
      if (conn) await release(tx, connectionId);
      return null;
    }
    const [prefs] = await tx.execute<{ language: string | null; zone: string }>(sql`
      select (select language from app.user_preferences where staff_id = ${conn.staffId}) as language, current_setting('TimeZone') as zone`);
    const lang: Lang = prefs?.language === "es" || prefs?.language === "en" ? prefs.language : maker.fallbackLanguage;
    const origin = maker.origin(conn.app) ?? maker.origin(conn.app === "field" ? "staff" : "field");
    const app: CalendarApp = maker.origin(conn.app) ? conn.app : conn.app === "field" ? "staff" : "field";
    const items = origin ? await calendarItems(tx, conn.staffId) : [];
    const links = await tx.select().from(calendarEventLinks).where(eq(calendarEventLinks.connectionId, connectionId));
    const [cut] = await tx.execute<{ at: string }>(sql`select (current_date - ${CALENDAR_WINDOW.daysBack}::int)::timestamptz as at`);
    return { conn, lang, zone: prefs!.zone, app, origin, items, links, windowStart: new Date(cut!.at).getTime() };
  });
  if (!plan) return { state: "busy" };
  const { conn, links } = plan;
  const access = { provider: conn.provider, tokenRef: conn.tokenRef };
  const key = (kind: string, id: string) => `${kind}:${id}`;
  const linked = new Map(links.map((l) => [key(l.sourceKind, l.sourceId), l]));
  const wanted = new Map(
    plan.origin
      ? plan.items.map((item) => {
          const event = calendarEvent(item, { lang: plan.lang, timeZone: plan.zone, title: maker.title, link: calendarLink(plan.origin!, plan.app, item.kind, item.id) });
          return [key(item.kind, item.id), { item, event, fingerprint: calendarFingerprint(event) }] as const;
        })
      : [],
  );
  const saved: { kind: CalendarSourceKind; id: string; eventId: string; fingerprint: string; endsAt: string; linkId: string | null }[] = [];
  const removed: string[] = [];
  // An item that ended before the window is let go: its event stays as it was.
  const letGo = links.filter((l) => !wanted.has(key(l.sourceKind, l.sourceId)) && l.endsAt.getTime() < plan.windowStart).map((l) => l.id);
  let problem: CalendarProblem | null = null;
  try {
    for (const [k, w] of wanted) {
      const link = linked.get(k);
      if (link?.fingerprint === w.fingerprint) continue;
      const { eventId } = await adapter.put(access, link?.eventId ?? null, w.event);
      saved.push({ kind: w.item.kind, id: w.item.id, eventId, fingerprint: w.fingerprint, endsAt: w.item.endsAt, linkId: link?.id ?? null });
    }
    for (const link of links) {
      if (wanted.has(key(link.sourceKind, link.sourceId)) || letGo.includes(link.id)) continue;
      await adapter.remove(access, link.eventId);
      removed.push(link.id);
    }
  } catch (e) {
    if (!(e instanceof CalendarRefused)) throw e;
    problem = e.failure;
  }
  await withTenant(db, { tenantId }, async (tx) => {
    for (const s of saved) {
      if (s.linkId) {
        await tx.update(calendarEventLinks).set({ eventId: s.eventId, fingerprint: s.fingerprint, endsAt: new Date(s.endsAt), syncedAt: sql`now()` }).where(eq(calendarEventLinks.id, s.linkId));
      } else {
        await tx.insert(calendarEventLinks).values({ connectionId, staffId: conn.staffId, sourceKind: s.kind, sourceId: s.id, eventId: s.eventId, fingerprint: s.fingerprint, endsAt: new Date(s.endsAt) });
      }
    }
    const gone = [...removed, ...letGo];
    if (gone.length) await tx.delete(calendarEventLinks).where(inArray(calendarEventLinks.id, gone));
    await tx
      .update(calendarConnections)
      .set(problem ? { state: "needs_attention", problem, busyUntil: null } : { state: "connected", problem: null, syncedAt: sql`now()`, busyUntil: null })
      .where(and(eq(calendarConnections.id, connectionId), sql`${calendarConnections.state} <> 'removing'`));
    await release(tx, connectionId);
  });
  if (problem) return { state: "needs_attention", problem };
  return { state: "synced", added: saved.filter((s) => !s.linkId).length, changed: saved.filter((s) => s.linkId).length, removed: removed.length };
}

/**
 * CAL-02: take Tendline's events back out of a calendar, give access back,
 * and delete the connection. When the provider is down it stays "removing"
 * and the next pass tries again; when access already ended there is nothing
 * left to remove, so it is deleted. Returns whether it is gone.
 */
export async function removeCalendarConnection(db: Db, tenantId: string, connectionId: string, adapter: CalendarAdapter): Promise<boolean> {
  const plan = await withTenant(db, { tenantId }, async (tx) => {
    const conn = await hold(tx, connectionId);
    if (!conn) return null;
    const links = await tx.select({ id: calendarEventLinks.id, eventId: calendarEventLinks.eventId }).from(calendarEventLinks).where(eq(calendarEventLinks.connectionId, connectionId));
    return { conn, links };
  });
  if (!plan) return false;
  const access = { provider: plan.conn.provider, tokenRef: plan.conn.tokenRef };
  const removed: string[] = [];
  let down = false;
  try {
    for (const link of plan.links) {
      await adapter.remove(access, link.eventId);
      removed.push(link.id);
    }
    await adapter.revoke(access);
  } catch (e) {
    if (!(e instanceof CalendarRefused)) throw e;
    down = e.failure === "provider_failed";
  }
  await withTenant(db, { tenantId }, async (tx) => {
    if (down) {
      if (removed.length) await tx.delete(calendarEventLinks).where(inArray(calendarEventLinks.id, removed));
      await release(tx, connectionId);
    } else {
      await tx.delete(calendarConnections).where(eq(calendarConnections.id, connectionId));
    }
  });
  return !down;
}

/** CAL-02: a person made inactive is disconnected; the next calendar pass takes their events out. */
export async function disconnectCalendar(tx: Tx, staffId: string): Promise<number> {
  const rows = await tx
    .update(calendarConnections)
    .set({ state: "removing", problem: null })
    .where(and(eq(calendarConnections.staffId, staffId), sql`${calendarConnections.state} <> 'removing'`))
    .returning({ id: calendarConnections.id });
  return rows.length;
}

/**
 * The event maker for one agency: its apps' addresses from its domains, written
 * the way the caller writes links ("https://{host}"), and its language for
 * people who have not chosen one.
 */
export async function calendarMakerFor(db: Db, tenantId: string, opts: { staffOrigin: string; fieldOrigin: string; title: CalendarEventMaker["title"] }): Promise<CalendarEventMaker> {
  const domains = await domainsOf(db, tenantId);
  const main = (kind: string) => domains.find((d) => d.kind === kind && d.is_primary) ?? domains.find((d) => d.kind === kind);
  const hosts: Record<CalendarApp, string | null> = { staff: main("app")?.host ?? null, field: main("field")?.host ?? null };
  const branding = hosts.staff ? await getPublicBranding(db, hosts.staff) : null;
  return {
    title: opts.title,
    fallbackLanguage: branding?.defaultLanguage ?? "en",
    origin: (app) => {
      const host = hosts[app];
      return host ? (app === "staff" ? opts.staffOrigin : opts.fieldOrigin).replace("{host}", host) : null;
    },
  };
}
