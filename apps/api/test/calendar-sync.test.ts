// CAL-01 to CAL-05 (D-86): calendar sync with the test calendar. The switch,
// the agency's choices, connecting through the redirect, a sync that sends
// only what changed, no client data in any event, and disconnecting. Synthetic
// people only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { calendarMakerFor, importTenants, removeCalendarConnection, resolveTenant, syncCalendarConnection, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import { testCalendar } from "@tendline/adapter-calendar";
import { terms } from "@tendline/i18n";
import type { CalendarStart, CalendarSyncSettings, ClientDetail, MyCalendar, MyTimeOff, RegionalCenterDetail, RegionalCenterSummary, StaffDetail, TimeOff } from "@tendline/contracts";
import { createApp } from "../src/app.ts";

let t: TestDatabase;
const host = "app.demo.localhost";
const calendar = testCalendar();
const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true, calendar, calendarStateSecret: "calendar-test-secret-at-least-32-characters", staffOrigin: "https://{host}" });
const call = (path: string, init?: RequestInit) =>
  app().request(`http://x/api/v1${path}`, { ...init, headers: { host, "content-type": "application/json", "x-time-zone": "America/Los_Angeles", ...init?.headers } });
const send = (path: string, method: string, body?: object, as?: string) =>
  call(path, { method, headers: as ? { "x-tendline-dev-staff": as } : {}, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
const get = async <T>(path: string, as?: string) => (await call(path, { headers: as ? { "x-tendline-dev-staff": as } : {} })).json() as Promise<T>;
const message = async (res: Response) => ((await res.json()) as { error: { message: string } }).error.message;

const agencyToday = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
const plus = (day: string, n: number) => {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

let tenantId: string;
let ana: string; // consultant
let cruz: string; // consultant
let ops: string; // operations
let clientId: string;
let authId: string;
const CLIENT = { firstName: "Itzel", lastName: "Marchetti", uci: "7330441" };

const flag = (on: boolean) => t.owner.db.execute(sql`update platform.tenants set feature_flags = feature_flags || jsonb_build_object('calendar_sync', ${on}::boolean) where id = ${tenantId}`);
const maker = () => calendarMakerFor(t.app.db, tenantId, { staffOrigin: "https://{host}", fieldOrigin: "https://{host}", title: (kind, lang) => terms(lang).calendarEventKind[kind] });
const connectionOf = async (staffId: string) =>
  (await withTenant(t.app.db, { tenantId }, (tx) => tx.execute<{ id: string; token_ref: string; state: string; problem: string | null }>(sql`select id, token_ref, state, problem from app.calendar_connections where staff_id = ${staffId}`)))[0];

/** CAL-02: the whole redirect, as the app's callback page runs it. */
async function connect(as: string, app: "staff" | "field" = "staff") {
  const start = await send("/me/calendar/start", "POST", { provider: "test", app }, as);
  expect(start.status).toBe(200);
  const url = new URL(((await start.json()) as CalendarStart).url);
  expect(url.pathname).toBe(app === "staff" ? "/settings/calendar/callback" : "/me/calendar/callback");
  return send("/me/calendar/connect", "POST", { code: url.searchParams.get("code"), state: url.searchParams.get("state") }, as);
}

const book = async (day: string, start = "09:00", end = "10:00", staffId = ana) => {
  const res = await send("/visits", "POST", { clientId, authorizationId: authId, staffId, day, start, end, location: "home" });
  expect(res.status).toBe(201);
  return ((await res.json()) as { id: string }).id;
};

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({
    ownerUrl: t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner"),
    tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)),
    withLocalDomains: true,
  });
  tenantId = (await resolveTenant(t.app.db, host))!.tenantId;
  await withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`delete from app.holidays`));
  const person = async (name: string, email: string, roles = ["consultant"]) =>
    ((await (await send("/staff", "POST", { name, email, roles, title: roles[0], region: "North", languages: ["en"] })).json()) as StaffDetail).id;
  ana = await person("Anaïs Calvillo", "anais.calvillo@demo.example.test");
  cruz = await person("Cruz Okafor", "cruz.okafor@demo.example.test");
  ops = await person("Odalys Ferreira", "odalys.ferreira@demo.example.test", ["operations"]);
  // Ana reads English; Cruz has no language of his own, so he gets the agency's Spanish.
  expect((await send("/me/preferences", "PATCH", { language: "en" }, ana)).status).toBe(200);
  const centers = (await get<{ items: RegionalCenterSummary[] }>("/settings/regional-centers")).items;
  const center = await get<RegionalCenterDetail>(`/settings/regional-centers/${centers[0]!.id}`);
  const fbs = center.services.find((s) => s.kind === "fbs")!;
  clientId = ((await (await send("/clients", "POST", { ...CLIENT, dob: "2012-05-09", regionalCenterId: center.id, services: ["fbs"] })).json()) as ClientDetail).id;
  authId = ((await (
    await send(`/clients/${clientId}/authorizations`, "POST", { vendorServiceId: fbs.id, number: "CAL-AUTH-1", startDate: plus(agencyToday(), -60), endDate: plus(agencyToday(), 200), unitsAuthorized: 4000 })
  ).json()) as ClientDetail).authorizations.find((a) => a.number === "CAL-AUTH-1")!.id;
});
afterAll(async () => {
  await t?.drop();
});

describe("Calendar sync (CAL-01 to CAL-05)", () => {
  it("CAL-01 is not there while the agency's switch is off", async () => {
    await flag(false);
    expect((await call("/settings/calendar-sync")).status).toBe(404);
    expect((await call("/me/calendar", { headers: { "x-tendline-dev-staff": ana } })).status).toBe(404);
    expect((await send("/me/calendar/start", "POST", { provider: "test", app: "staff" }, ana)).status).toBe(404);
  });

  it("CAL-01 lets the office turn it on with a provider, shows a sample event, and keeps staff out", async () => {
    await flag(true);
    const off = await get<CalendarSyncSettings>("/settings/calendar-sync");
    expect(off).toMatchObject({ enabled: false, providers: [], available: ["test"], connected: 0 });
    // CAL-04: the sample is what the sync sends: the kind, the times and a link by ID.
    // The reader has no language of their own, so the agency's (Spanish here).
    expect(off.sample.title).toBe("Visita");
    expect(off.sample.place).toBeNull();
    expect(off.sample.link).toMatch(/^https:\/\/app\.demo\.localhost\/visits\/[0-9a-f-]{36}$/);
    expect(await message(await send("/settings/calendar-sync", "PUT", { enabled: true, providers: [] }))).toBe("Choose at least one calendar provider to turn calendar sync on");
    expect((await send("/settings/calendar-sync", "PUT", { enabled: true, providers: ["outlook"] })).status).toBe(400);
    expect((await send("/settings/calendar-sync", "PUT", { enabled: true, providers: ["test"] }, ana)).status).toBe(403);
    // Staff see nothing to connect until the office turns it on.
    expect(await get<MyCalendar>("/me/calendar", ana)).toEqual({ offered: false, providers: [], connection: null });
    const on = await send("/settings/calendar-sync", "PUT", { enabled: true, providers: ["test", "google"] });
    expect(((await on.json()) as CalendarSyncSettings)).toMatchObject({ enabled: true, providers: ["test", "google"] });
    // Google is chosen but not set up on this server, so only the test calendar is offered.
    expect(await get<MyCalendar>("/me/calendar", ana)).toEqual({ offered: true, providers: ["test"], connection: null });
  });

  it("CAL-02 connects through the redirect and refuses a state that is not the reader's", async () => {
    const visit = await book(plus(agencyToday(), 3));
    // Someone else's state, a changed state, and a made-up one are refused.
    const started = await send("/me/calendar/start", "POST", { provider: "test", app: "staff" }, ana);
    expect(started.status, await started.clone().text()).toBe(200);
    const start = (await started.json()) as CalendarStart;
    const url = new URL(start.url);
    const state = url.searchParams.get("state")!;
    expect(state).not.toMatch(new RegExp(`${CLIENT.lastName}|${clientId}`));
    expect(await message(await send("/me/calendar/connect", "POST", { code: "test-code-test", state }, cruz))).toBe("This connect link has run out. Start again from your calendar page");
    expect((await send("/me/calendar/connect", "POST", { code: "test-code-test", state: `${state.slice(0, -2)}xx` }, ana)).status).toBe(400);
    expect((await send("/me/calendar/connect", "POST", { code: "nope", state }, ana)).status).toBe(400);

    const res = await connect(ana);
    expect(res.status).toBe(201);
    const mine = (await res.json()) as MyCalendar;
    expect(mine.connection).toMatchObject({ provider: "test", account: "Test calendar", state: "connected", problem: null, paused: false, events: 1 });
    expect(mine.connection!.syncedAt).not.toBeNull();
    expect((await send("/me/calendar/start", "POST", { provider: "test", app: "staff" }, ana)).status).toBe(409);

    const conn = (await connectionOf(ana))!;
    const [event] = [...calendar.events(conn.token_ref).values()];
    expect(event).toMatchObject({ title: "Visit", allDay: false, place: null, link: `https://app.demo.localhost/visits/${visit}` });
    expect((await get<CalendarSyncSettings>("/settings/calendar-sync")).connected).toBe(1);
  });

  it("CAL-03 calls the provider only for what was added, changed or removed", async () => {
    const conn = (await connectionOf(ana))!;
    const calls = () => calendar.calls.filter((c) => c.tokenRef === conn.token_ref).length;
    const sync = async () => syncCalendarConnection(t.app.db, tenantId, conn.id, calendar, await maker());

    let before = calls();
    expect(await sync()).toEqual({ state: "synced", added: 0, changed: 0, removed: 0 });
    expect(calls()).toBe(before);

    const moved = await book(plus(agencyToday(), 5));
    const cancelled = await book(plus(agencyToday(), 6));
    // Outside the window: 61 days ahead goes later; another person's visit never.
    await book(plus(agencyToday(), 62));
    await book(plus(agencyToday(), 4), "13:00", "14:00", cruz);
    expect(await sync()).toEqual({ state: "synced", added: 2, changed: 0, removed: 0 });

    before = calls();
    expect((await send(`/visits/${moved}`, "PATCH", { start: "11:00", end: "12:30" })).status).toBe(200);
    expect((await send(`/visits/${cancelled}`, "PATCH", { status: "cancelled", cancelReason: "Family cancelled" })).status).toBe(200);
    expect(await sync()).toEqual({ state: "synced", added: 0, changed: 1, removed: 1 });
    expect(calls() - before).toBe(2);
    const events = [...calendar.events(conn.token_ref).values()];
    expect(events.map((e) => e.link).sort()).toEqual(
      expect.arrayContaining([`https://app.demo.localhost/visits/${moved}`]),
    );
    expect(events.some((e) => e.link.endsWith(cancelled))).toBe(false);
    expect(events).toHaveLength(2);
  });

  it("CAL-03 sends approved time off and company events meant for the person", async () => {
    const conn = (await connectionOf(ana))!;
    const day = plus(agencyToday(), 10);
    expect((await send("/calendar/events", "POST", { title: "Team meeting", titleEs: "Reunión del equipo", place: "Main office", day, startsAt: "15:00", endsAt: "16:00", forRoles: ["consultant"] })).status).toBe(201);
    expect((await send("/calendar/events", "POST", { title: "Billing close", day, forRoles: ["billing"] })).status).toBe(201);
    const vacation = (await get<MyTimeOff>("/me/time-off", ana)).kinds.find((k) => k.code === "vacation")!;
    const off = (await (await send("/me/time-off", "POST", { kindId: vacation.id, firstDay: plus(day, 1), lastDay: plus(day, 2) }, ana)).json()) as TimeOff;
    await syncCalendarConnection(t.app.db, tenantId, conn.id, calendar, await maker());
    // Waiting time off is not in the calendar; approved time off is, all day.
    expect([...calendar.events(conn.token_ref).values()].some((e) => e.link.endsWith("/time-off"))).toBe(false);
    expect((await send(`/time-off/${off.id}/approve`, "POST", {}, ops)).status).toBe(200);
    await syncCalendarConnection(t.app.db, tenantId, conn.id, calendar, await maker());
    const events = [...calendar.events(conn.token_ref).values()];
    expect(events.filter((e) => e.link === "https://app.demo.localhost/time-off").map((e) => [e.title, e.allDay, e.start, e.end])).toEqual([["Time off", true, plus(day, 1), plus(day, 3)]]);
    expect(events.filter((e) => e.link === "https://app.demo.localhost/calendar").map((e) => [e.title, e.place, e.allDay])).toEqual([["Team meeting", "Main office", false]]);
  });

  it("CAL-04 never puts a client's name, UCI, authorization or ID in an event", async () => {
    const conn = (await connectionOf(ana))!;
    const payloads = [...calendar.events(conn.token_ref).values()];
    expect(payloads.length).toBeGreaterThan(0);
    for (const p of payloads) {
      expect(Object.keys(p).sort()).toEqual(["allDay", "end", "link", "place", "start", "timeZone", "title"]);
      const text = JSON.stringify(p);
      for (const secret of [CLIENT.firstName, CLIENT.lastName, CLIENT.uci, clientId, authId, "CAL-AUTH-1", "IM"]) expect(text).not.toContain(secret);
    }
  });

  it("CAL-03 marks a refused calendar as needing attention and keeps going for everyone else", async () => {
    expect((await connect(cruz, "field")).status).toBe(201);
    const ref = (await connectionOf(ana))!.token_ref;
    calendar.fail(ref, "access_ended");
    await book(plus(agencyToday(), 7));
    const conn = (await connectionOf(ana))!;
    expect(await syncCalendarConnection(t.app.db, tenantId, conn.id, calendar, await maker())).toEqual({ state: "needs_attention", problem: "access_ended" });
    expect((await get<MyCalendar>("/me/calendar", ana)).connection).toMatchObject({ state: "needs_attention", problem: "access_ended" });
    // Booking still works, and Cruz's calendar still syncs; his links open the consultant app's pages.
    const cruzVisit = await book(plus(agencyToday(), 8), "08:00", "09:00", cruz);
    const theirs = (await connectionOf(cruz))!;
    expect((await syncCalendarConnection(t.app.db, tenantId, theirs.id, calendar, await maker())).state).toBe("synced");
    expect([...calendar.events(theirs.token_ref).values()].filter((e) => e.link === `https://field.demo.localhost/visits/${cruzVisit}`).map((e) => e.title)).toEqual(["Visita"]);
    calendar.fail(ref, null);
    expect((await (await send("/me/calendar/sync", "POST", {}, ana)).json()) as MyCalendar).toMatchObject({ connection: { state: "connected", problem: null } });
  });

  it("CAL-02 disconnecting takes Tendline's events back out", async () => {
    const ref = (await connectionOf(ana))!.token_ref;
    expect(calendar.events(ref).size).toBeGreaterThan(0);
    const res = await send("/me/calendar", "DELETE", undefined, ana);
    expect(((await res.json()) as MyCalendar).connection).toBeNull();
    expect(calendar.events(ref).size).toBe(0);
    expect(await connectionOf(ana)).toBeUndefined();
  });

  it("CAL-02 a person made inactive is disconnected and their events removed", async () => {
    const conn = (await connectionOf(cruz))!;
    expect(calendar.events(conn.token_ref).size).toBeGreaterThan(0);
    expect((await send(`/staff/${cruz}`, "PATCH", { active: false })).status).toBe(200);
    expect((await connectionOf(cruz))!.state).toBe("removing");
    expect(await removeCalendarConnection(t.app.db, tenantId, conn.id, calendar)).toBe(true);
    expect(calendar.events(conn.token_ref).size).toBe(0);
    expect(await connectionOf(cruz)).toBeUndefined();
  });
});
