// CAL-01 to CAL-05 (D-86): calendar sync. Behind the calendar_sync switch
// (TEN-08): every route here answers 404 while it is off. Owner and Operations
// choose on Settings: Calendar sync whether staff may connect a calendar and
// which providers; each person connects their own from their own page in the
// staff or consultant app. The worker keeps calendars up to date (CAL-03).
//
// Connecting is an OAuth-style redirect. The state is signed, lasts 10 minutes
// and carries IDs only (agency, person, provider, app): never client data.
// The provider's tokens never reach this API's database (CAL-05).
import { createHmac, timingSafeEqual } from "node:crypto";
import { Hono, type Context } from "hono";
import { eq, ne, sql } from "drizzle-orm";
import {
  agencySettings,
  auditEvents,
  calendarConnections,
  calendarEvent,
  calendarEventLinks,
  calendarLink,
  calendarMakerFor,
  removeCalendarConnection,
  syncCalendarConnection,
  tenantFlags,
  withTenant,
  type Db,
  type Tx,
} from "@tendline/db";
import { CalendarRefused, type CalendarAdapter } from "@tendline/adapter-calendar";
import {
  CALENDAR_APPS,
  CALENDAR_CALLBACKS,
  CALENDAR_PROVIDERS,
  CALENDAR_STATE_MINUTES,
  tenantFlagOn,
  type CalendarApp,
  type CalendarConnectInput,
  type CalendarProvider,
  type CalendarSourceKind,
  type CalendarStart,
  type CalendarStartInput,
  type CalendarSyncInput,
  type CalendarSyncSettings,
  type MyCalendar,
} from "@tendline/contracts";
import { terms } from "@tendline/i18n";
import { audit } from "./audit.ts";
import { type Env, fail } from "./http.ts";
import { asBody, Invalid } from "./parse.ts";

export interface CalendarSyncOptions {
  calendar: CalendarAdapter | null;
  /** Signs the connect state. At least 32 characters in production (the sign-in secret). */
  stateSecret: string;
  /** How links to the staff and consultant apps are written, with {host}. */
  staffOrigin: string;
  fieldOrigin: string;
  /** Runs the first sync after the answer is sent. Without it the request waits for it (tests). */
  background?: ((task: Promise<unknown>) => void) | undefined;
}

/** A made-up visit ID for the settings page's sample event: the shape of a real link, pointing at nothing. */
const SAMPLE_ID = "3f2b8c1e-5d4a-4e7b-9a60-1c2d3e4f5a6b";

/** CAL-04: an event's title is its kind, in the person's language. */
const title = (kind: CalendarSourceKind, lang: "en" | "es") => terms(lang).calendarEventKind[kind];

function parseSettings(raw: unknown): CalendarSyncInput {
  const b = asBody(raw);
  if (typeof b.enabled !== "boolean") throw new Invalid("Send enabled as true or false");
  if (!Array.isArray(b.providers) || !b.providers.every((p) => CALENDAR_PROVIDERS.includes(p as CalendarProvider))) throw new Invalid(`Send providers as a list of ${CALENDAR_PROVIDERS.join(", ")}`);
  const providers = [...new Set(b.providers as CalendarProvider[])];
  if (b.enabled && providers.length === 0) throw new Invalid("Choose at least one calendar provider to turn calendar sync on");
  return { enabled: b.enabled, providers };
}

export function calendarSyncRoutes(db: Db, opts: CalendarSyncOptions) {
  const r = new Hono<Env>();
  const adapter = opts.calendar;
  const available = (adapter?.providers ?? []).filter((p): p is CalendarProvider => CALENDAR_PROVIDERS.includes(p as CalendarProvider));
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles }, fn);
  const maker = (tenantId: string) => calendarMakerFor(db, tenantId, { staffOrigin: opts.staffOrigin, fieldOrigin: opts.fieldOrigin, title });

  // CAL-01: nothing here exists for an agency without the switch.
  // Mounted at the root, so the check names its own paths only.
  const switchedOn = async (c: Context<Env>, next: () => Promise<void>) => {
    if (!tenantFlagOn(await tenantFlags(db, c.var.tenantId), "calendar_sync")) return fail(c, 404, "NOT_FOUND", "Not found");
    await next();
  };
  r.use("/settings/calendar-sync", switchedOn);
  r.use("/me/calendar", switchedOn);
  r.use("/me/calendar/*", switchedOn);

  const settingsOf = async (tx: Tx) => {
    const [row] = await tx.select({ on: agencySettings.calendarSyncOn, providers: agencySettings.calendarProviders }).from(agencySettings);
    return { enabled: row?.on ?? false, providers: row?.providers ?? [] };
  };

  /** CAL-02: the reader's own page. */
  const mine = async (c: Context<Env>): Promise<MyCalendar> =>
    inTenant(c, async (tx) => {
      const s = await settingsOf(tx);
      const providers = s.enabled ? s.providers.filter((p) => available.includes(p)) : [];
      const me = c.var.userId;
      if (!me) return { offered: false, providers: [], connection: null };
      const [conn] = await tx
        .select({
          id: calendarConnections.id,
          provider: calendarConnections.provider,
          account: calendarConnections.account,
          state: calendarConnections.state,
          problem: calendarConnections.problem,
          connectedAt: calendarConnections.connectedAt,
          syncedAt: calendarConnections.syncedAt,
        })
        .from(calendarConnections)
        .where(eq(calendarConnections.staffId, me));
      const events = conn ? (await tx.select({ n: sql<number>`count(*)::int` }).from(calendarEventLinks).where(eq(calendarEventLinks.connectionId, conn.id)))[0]!.n : 0;
      return {
        offered: providers.length > 0,
        providers,
        connection: conn
          ? {
              provider: conn.provider,
              account: conn.account,
              state: conn.state,
              problem: conn.problem,
              connectedAt: conn.connectedAt.toISOString(),
              syncedAt: conn.syncedAt?.toISOString() ?? null,
              events,
              paused: conn.state !== "removing" && !providers.includes(conn.provider),
            }
          : null,
      };
    });

  /** The first sync, or one the person asked for. A provider's refusal is kept on the connection, never thrown. */
  const syncNow = async (c: Context<Env>, connectionId: string) => {
    const run = maker(c.var.tenantId).then((m) => syncCalendarConnection(db, c.var.tenantId, connectionId, adapter!, m));
    if (opts.background) opts.background(run);
    else await run;
  };

  // CAL-01: the agency's choices, what this server can connect, and a sample event.
  const agencyPage = async (c: Context<Env>): Promise<CalendarSyncSettings> => {
    const m = await maker(c.var.tenantId);
    return inTenant(c, async (tx): Promise<CalendarSyncSettings> => {
      const s = await settingsOf(tx);
      const [counted] = await tx.select({ n: sql<number>`count(*)::int` }).from(calendarConnections).where(ne(calendarConnections.state, "removing"));
      const [when] = await tx.execute<{ s: Date | string; e: Date | string; zone: string; lang: string | null }>(sql`
        select (current_date + 1 + time '09:00') at time zone current_setting('TimeZone') as s,
               (current_date + 1 + time '10:00') at time zone current_setting('TimeZone') as e,
               current_setting('TimeZone') as zone,
               (select language from app.user_preferences where staff_id = ${c.var.userId}) as lang`);
      const lang = when!.lang === "es" || when!.lang === "en" ? when!.lang : m.fallbackLanguage;
      const at = (v: Date | string) => new Date(v).toISOString();
      const origin = m.origin("staff") ?? m.origin("field") ?? "";
      const sample = calendarEvent(
        { kind: "visit", id: SAMPLE_ID, allDay: false, start: at(when!.s), end: at(when!.e), endsAt: at(when!.e), title: null, place: null },
        { lang, timeZone: when!.zone, title, link: calendarLink(origin, m.origin("staff") ? "staff" : "field", "visit", SAMPLE_ID) },
      );
      return { ...s, available, connected: counted!.n, sample };
    });
  };
  r.get("/settings/calendar-sync", async (c) => c.json(await agencyPage(c)));

  r.put("/settings/calendar-sync", async (c) => {
    const input = parseSettings(await c.req.json().catch(() => null));
    if (input.providers.includes("test") && !available.includes("test")) throw new Invalid("The test calendar is only for development");
    await inTenant(c, async (tx) => {
      await tx
        .insert(agencySettings)
        .values({ calendarSyncOn: input.enabled, calendarProviders: input.providers, updatedBy: c.var.userId })
        .onConflictDoUpdate({ target: agencySettings.tenantId, set: { calendarSyncOn: input.enabled, calendarProviders: input.providers, updatedAt: sql`now()`, updatedBy: c.var.userId } });
      await tx.insert(auditEvents).values(audit(c, "update", "agency_settings", null, null, { fields: ["calendarSyncOn", "calendarProviders"], ...input }));
    });
    return c.json(await agencyPage(c));
  });

  // CAL-02: the reader's own calendar. Someone who is not a staff member (local development) is offered nothing.
  r.get("/me/calendar", async (c) => c.json(await mine(c)));

  // CAL-02: where to send the person to allow access.
  r.post("/me/calendar/start", async (c) => {
    const me = c.var.userId;
    if (!me) return fail(c, 401, "AUTH_REQUIRED", "Sign in to connect your calendar");
    const b = asBody(await c.req.json().catch(() => null));
    const input = { provider: b.provider, app: b.app } as CalendarStartInput;
    if (!CALENDAR_APPS.includes(input.app)) throw new Invalid(`Send app as ${CALENDAR_APPS.join(" or ")}`);
    const page = await mine(c);
    if (!page.providers.includes(input.provider)) throw new Invalid("Your agency does not offer that calendar");
    if (page.connection) return fail(c, 409, "ALREADY_CONNECTED", "You already have a calendar connected. Disconnect it first");
    const state = signState(opts.stateSecret, { t: c.var.tenantId, s: me, p: input.provider, a: input.app, e: Date.now() + CALENDAR_STATE_MINUTES * 60_000 });
    return c.json({ url: adapter!.authorizeUrl(input.provider, state, redirectUri(c, input.app)) } satisfies CalendarStart);
  });

  // CAL-02: the provider sent the person back with a code. Trade it, keep the connection, and sync.
  r.post("/me/calendar/connect", async (c) => {
    const me = c.var.userId;
    if (!me) return fail(c, 401, "AUTH_REQUIRED", "Sign in to connect your calendar");
    const b = asBody(await c.req.json().catch(() => null)) as Partial<CalendarConnectInput>;
    if (typeof b.code !== "string" || typeof b.state !== "string" || b.code.length > 2000) throw new Invalid("Send the code and state the calendar sent back");
    const state = readState(opts.stateSecret, b.state);
    if (!state || state.t !== c.var.tenantId || state.s !== me) throw new Invalid("This connect link has run out. Start again from your calendar page");
    const page = await mine(c);
    if (!page.providers.includes(state.p)) throw new Invalid("Your agency does not offer that calendar");
    if (page.connection) return fail(c, 409, "ALREADY_CONNECTED", "You already have a calendar connected. Disconnect it first");
    let got: { account: string; tokenRef: string };
    try {
      got = await adapter!.exchange(state.p, b.code, redirectUri(c, state.a));
    } catch (e) {
      if (e instanceof CalendarRefused) throw new Invalid("The calendar did not give Tendline access. Start again from your calendar page");
      throw e;
    }
    const id = await inTenant(c, async (tx) => {
      const [row] = await tx
        .insert(calendarConnections)
        .values({ staffId: me, provider: state.p, account: got.account.slice(0, 200), tokenRef: got.tokenRef, app: state.a })
        .returning({ id: calendarConnections.id });
      await tx.insert(auditEvents).values(audit(c, "create", "calendar_connection", row!.id, null, { provider: state.p }));
      return row!.id;
    });
    await syncNow(c, id);
    return c.json(await mine(c), 201);
  });

  // CAL-02, CAL-03: sync now, after a problem the person fixed.
  r.post("/me/calendar/sync", async (c) => {
    const conn = await ownConnection(c);
    if (!conn) return fail(c, 404, "NOT_FOUND", "You have no calendar connected");
    if (conn.state === "removing") return fail(c, 409, "REMOVING", "Your calendar is being disconnected");
    if (!adapter || (await mine(c)).connection?.paused) return fail(c, 409, "PAUSED", "Your agency has paused calendar sync");
    await syncNow(c, conn.id);
    return c.json(await mine(c));
  });

  // CAL-02: disconnect. Tendline takes its events back out; if the provider is down, the worker finishes it.
  r.delete("/me/calendar", async (c) => {
    const conn = await ownConnection(c);
    if (!conn) return fail(c, 404, "NOT_FOUND", "You have no calendar connected");
    await inTenant(c, async (tx) => {
      await tx.update(calendarConnections).set({ state: "removing", problem: null }).where(eq(calendarConnections.id, conn.id));
      await tx.insert(auditEvents).values(audit(c, "update", "calendar_connection", conn.id, null, { state: "removing" }));
    });
    if (adapter) await removeCalendarConnection(db, c.var.tenantId, conn.id, adapter);
    return c.json(await mine(c));
  });

  const ownConnection = async (c: Context<Env>) => {
    const me = c.var.userId;
    if (!me) return null;
    const [conn] = await inTenant(c, (tx) =>
      tx.select({ id: calendarConnections.id, state: calendarConnections.state }).from(calendarConnections).where(eq(calendarConnections.staffId, me)),
    );
    return conn ?? null;
  };

  /** The app's own callback page, on the address this request came through: never one the caller names. */
  const redirectUri = (c: Context<Env>, app: CalendarApp) => `${(app === "staff" ? opts.staffOrigin : opts.fieldOrigin).replace("{host}", c.var.host)}${CALENDAR_CALLBACKS[app]}`;

  return r;
}

interface State {
  /** Agency, person, provider, app, and when it stops working (ms). IDs only. */
  t: string;
  s: string;
  p: CalendarProvider;
  a: CalendarApp;
  e: number;
}

const mac = (secret: string, body: string) => createHmac("sha256", secret).update(`calendar-state.${body}`).digest("base64url");

function signState(secret: string, state: State): string {
  const body = Buffer.from(JSON.stringify(state)).toString("base64url");
  return `${body}.${mac(secret, body)}`;
}

/** The state if it is ours, unchanged and not run out; null otherwise. */
function readState(secret: string, raw: string): State | null {
  const [body, given] = raw.split(".");
  if (!body || !given) return null;
  const a = Buffer.from(given);
  const b = Buffer.from(mac(secret, body));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  const state = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as State;
  if (typeof state.e !== "number" || state.e < Date.now()) return null;
  if (!CALENDAR_PROVIDERS.includes(state.p) || !CALENDAR_APPS.includes(state.a)) return null;
  return state;
}
