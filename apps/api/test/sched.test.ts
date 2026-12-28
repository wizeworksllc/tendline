// SCHED-01 to SCHED-04: visits that repeat, the checks each repeat runs, and
// the hours staff and clients are available. Synthetic people only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import type { ClientAvailability, ClientDetail, RegionalCenterDetail, RegionalCenterSummary, StaffAvailability, StaffDetail, VisitDetail, VisitOptions, VisitSeriesResult } from "@tendline/contracts";
import { createApp } from "../src/app.ts";
import { seriesDays } from "../src/visit-series.ts";

let t: TestDatabase;
const host = "app.demo.localhost";
const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true });
const call = (path: string, init?: RequestInit) =>
  app().request(`http://x/api/v1${path}`, { ...init, headers: { host, "content-type": "application/json", "x-time-zone": "America/Los_Angeles", ...init?.headers } });
const send = (path: string, method: string, body?: object, headers: Record<string, string> = {}) =>
  call(path, { method, headers, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
const get = async <T>(path: string, headers: Record<string, string> = {}) => (await call(path, { headers })).json() as Promise<T>;
const asStaff = (id: string) => ({ "x-tendline-dev-staff": id });

const agencyToday = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
const inDays = (n: number, from = agencyToday()) => {
  const d = new Date(`${from}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const isoDow = (day: string) => ((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;
/** The next Monday at least a week out, so every test day is in the future. */
const monday = (() => {
  const d = inDays(8);
  return inDays((8 - isoDow(d)) % 7, d);
})();

let tenantId: string;
let clientId: string;
let authId: string;
let ana: string;
let ben: string;

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({
    ownerUrl: t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner"),
    tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)),
    withLocalDomains: true,
  });
  tenantId = (await resolveTenant(t.app.db, host))!.tenantId;
  await withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`delete from app.holidays`));
  const centers = (await get<{ items: RegionalCenterSummary[] }>("/settings/regional-centers")).items;
  const center = await get<RegionalCenterDetail>(`/settings/regional-centers/${centers[0]!.id}`);
  const fbs = center.services.find((s) => s.kind === "fbs")!;
  clientId = ((await (
    await send("/clients", "POST", { firstName: "Rosalba", lastName: "Quintero", dob: "2011-03-14", regionalCenterId: center.id, services: ["fbs"], uci: "7310001" })
  ).json()) as ClientDetail).id;
  authId = ((await (
    await send(`/clients/${clientId}/authorizations`, "POST", { vendorServiceId: fbs.id, number: "SCH-1", startDate: inDays(-5), endDate: inDays(200), unitsAuthorized: 2000 })
  ).json()) as ClientDetail).authorizations.find((a) => a.number === "SCH-1")!.id;
  const person = async (name: string, email: string) =>
    ((await (await send("/staff", "POST", { name, email, roles: ["consultant"], title: "Consultant", region: "North", languages: ["en"] })).json()) as StaffDetail).id;
  ana = await person("Anaïs Villaseñor", "anais.villasenor@demo.example.test");
  ben = await person("Benicio Ochoa", "benicio.ochoa@demo.example.test");
});
afterAll(async () => {
  await t?.drop();
});

const series = (body: object) =>
  send("/visits/series", "POST", { clientId, authorizationId: authId, staffId: ana, day: monday, start: "09:00", end: "10:00", location: "home", weekdays: [1, 3], every: 1, ...body });

describe("Recurring visits (SCHED-01, SCHED-02)", () => {
  it("SCHED-01 names the chosen weekdays of every nth week, to a day or a count, at most 26 weeks", () => {
    expect(seriesDays({ day: "2027-03-01", weekdays: [1, 3], every: 1, until: "2027-03-14", count: null })).toEqual(["2027-03-01", "2027-03-03", "2027-03-08", "2027-03-10"]);
    expect(seriesDays({ day: "2027-03-03", weekdays: [1, 3], every: 2, until: null, count: 3 })).toEqual(["2027-03-03", "2027-03-15", "2027-03-17"]);
    expect(seriesDays({ day: "2027-03-01", weekdays: [1, 2, 3, 4, 5, 6, 7], every: 1, until: null, count: 500 })).toHaveLength(26 * 7);
  });

  it("SCHED-01 books a weekly series; each visit is an ordinary visit that knows its series", async () => {
    const res = await series({ until: inDays(13, monday) });
    expect(res.status).toBe(201);
    const made = (await res.json()) as VisitSeriesResult;
    expect(made).toMatchObject({ made: 4, skipped: [] });
    const first = await get<VisitDetail>(`/visits/${made.firstVisitId}`);
    expect(first.scheduledStart).toEqual({ day: monday, time: "09:00" });
    expect(first.series).toMatchObject({ weekdays: [1, 3], every: 1, firstDay: monday, untilDay: inDays(13, monday), count: null, later: 3 });
  });

  it("SCHED-01 refuses a rule with no end, two ends, or more than 26 weeks", async () => {
    expect((await series({})).status).toBe(400);
    expect((await series({ until: inDays(20, monday), count: 3 })).status).toBe(400);
    expect((await series({ until: inDays(26 * 7, monday) })).status).toBe(400);
    expect((await series({ count: 2, every: 5 })).status).toBe(400);
  });

  it("SCHED-02 lists the dates a holiday or another booking would skip, and books the rest once acknowledged", async () => {
    const start = inDays(28, monday);
    await send("/settings/holidays", "POST", { day: inDays(2, start), name: "Fixture Closed Day", policy: "closed" });
    // Ben already has a visit at that time on the second Monday.
    const ben1 = await send("/visits", "POST", { clientId, authorizationId: authId, staffId: ben, day: inDays(7, start), start: "09:30", end: "10:30", location: "home" });
    expect(ben1.status).toBe(201);
    const ask = await series({ staffId: ben, day: start, count: 4 });
    expect(ask.status).toBe(409);
    const { error } = (await ask.json()) as { error: { code: string; message: string } };
    expect(error.code).toBe("NEEDS_OK");
    expect(error.message).toContain("2 of 4 dates will not be booked:");
    expect(error.message).toContain("Fixture Closed Day is a holiday");
    expect(error.message).toContain("Benicio Ochoa already has a visit from 09:30 to 10:30");
    expect(error.message).toContain("book the other 2.");
    const ok = await series({ staffId: ben, day: start, count: 4, acknowledge: true });
    expect(ok.status).toBe(201);
    const made = (await ok.json()) as VisitSeriesResult;
    expect(made.made).toBe(2);
    expect(made.skipped).toEqual([
      { day: inDays(2, start), reason: "holiday" },
      { day: inDays(7, start), reason: "clash" },
    ]);
  });

  it("SCHED-02 skips the dates past the authorization's units, counting the series' own visits", async () => {
    const centers = (await get<{ items: RegionalCenterSummary[] }>("/settings/regional-centers")).items;
    const center = await get<RegionalCenterDetail>(`/settings/regional-centers/${centers[0]!.id}`);
    const unit = center.services.find((s) => s.kind === "fbs")!;
    const small = ((await (
      await send(`/clients/${clientId}/authorizations`, "POST", { vendorServiceId: unit.id, number: "SCH-SMALL", startDate: inDays(-5), endDate: inDays(200), unitsAuthorized: 2 })
    ).json()) as ClientDetail).authorizations.find((a) => a.number === "SCH-SMALL")!.id;
    const start = inDays(56, monday);
    // The service is billed by the hour: 2 units hold two one-hour visits.
    const res = await series({ authorizationId: small, day: start, weekdays: [2], count: 3, acknowledge: true });
    expect(res.status).toBe(201);
    expect((await res.json()) as VisitSeriesResult).toMatchObject({ made: 2, skipped: [{ day: inDays(15, start), reason: "auth_units" }] });
  });

  it("SCHED-01 changes this and later visits, and cancels them, leaving the earlier ones", async () => {
    const start = inDays(84, monday);
    const made = (await (await series({ day: start, weekdays: [4], count: 4 })).json()) as VisitSeriesResult;
    const all = (await get<VisitDetail>(`/visits/${made.firstVisitId}`)).series!;
    expect(all.later).toBe(3);
    const ids = await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute<{ id: string }>(sql`select id from app.visits where series_id = ${all.id} order by scheduled_start`),
    );
    const second = ids[1]!.id;
    const moved = await send(`/visits/${second}`, "PATCH", { start: "13:00", end: "14:00", scope: "later" });
    expect(moved.status).toBe(200);
    const times = async () => Promise.all(ids.map(async (v) => (await get<VisitDetail>(`/visits/${v.id}`)).scheduledStart.time));
    expect(await times()).toEqual(["09:00", "13:00", "13:00", "13:00"]);
    // One visit changes on its own and stays in the series.
    expect((await send(`/visits/${ids[3]!.id}`, "PATCH", { start: "15:00", end: "16:00" })).status).toBe(200);
    expect(await times()).toEqual(["09:00", "13:00", "13:00", "15:00"]);
    expect((await send(`/visits/${second}`, "PATCH", { day: inDays(1, start), scope: "later" })).status).toBe(400);
    const cancelled = await send(`/visits/${ids[2]!.id}`, "PATCH", { status: "cancelled", cancelReason: "Family moved", scope: "later" });
    expect(cancelled.status).toBe(200);
    const states = await Promise.all(ids.map(async (v) => (await get<VisitDetail>(`/visits/${v.id}`)).status));
    expect(states).toEqual(["scheduled", "scheduled", "cancelled", "cancelled"]);
    expect((await get<VisitDetail>(`/visits/${second}`)).series!.later).toBe(0);
  });
});

describe("A consultant plans their own month (SCHED-06)", () => {
  const audits = (actor: string, action: string) =>
    withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute<{ n: number }>(sql`select count(*)::int as n from app.audit_events where entity = 'visit' and action = ${action} and actor_id = ${actor}`),
    ).then((r) => r[0]!.n);

  it("SCHED-06 a consultant books their own repeating visits, never someone else's, and each one is audited", async () => {
    const carla = ((await (await send("/staff", "POST", { name: "Carla Ybarra", email: "carla.ybarra@demo.example.test", roles: ["consultant"], title: "Consultant", region: "North", languages: ["en", "es"] })).json()) as StaffDetail).id;
    expect((await send(`/clients/${clientId}/team`, "POST", { staffId: carla, role: "consultant" })).status).toBe(201);
    const me = asStaff(carla);
    const options = await get<VisitOptions>("/visits/options", me);
    expect(options.staff.map((s) => s.id)).toEqual([carla]);
    expect(options.clients.map((c) => c.id)).toContain(clientId);

    const start = inDays(112, monday);
    const rule = { clientId, authorizationId: authId, day: start, start: "09:00", end: "10:00", location: "home", weekdays: [5], every: 1, count: 3 };
    const before = await audits(carla, "create");
    const made = await send("/visits/series", "POST", { ...rule, staffId: carla }, me);
    expect(made.status).toBe(201);
    const series = (await made.json()) as VisitSeriesResult;
    expect(series.made).toBe(3);
    expect(await audits(carla, "create")).toBe(before + 3);

    const forBen = await send("/visits/series", "POST", { ...rule, staffId: ben }, me);
    expect(forBen.status).toBe(400);
    expect(((await forBen.json()) as { error: { message: string } }).error.message).toContain("only your own visits");
    expect((await send("/visits", "POST", { clientId, authorizationId: authId, staffId: ben, day: inDays(1, start), start: "09:00", end: "10:00", location: "home" }, me)).status).toBe(400);
  });

  it("SCHED-06 a consultant moves and cancels their own visits, cannot hand one to someone else or touch another person's, and the office still can", async () => {
    const carla = (await get<{ items: { id: string; name: string }[] }>("/staff?q=Carla")).items[0]!.id;
    const me = asStaff(carla);
    const start = inDays(140, monday);
    const series = (await (
      await send("/visits/series", "POST", { clientId, authorizationId: authId, staffId: carla, day: start, start: "09:00", end: "10:00", location: "home", weekdays: [5], every: 1, count: 3 }, me)
    ).json()) as VisitSeriesResult;
    const first = series.firstVisitId;
    const changes = await audits(carla, "update");
    expect((await send(`/visits/${first}`, "PATCH", { start: "11:00", end: "12:00", scope: "later" }, me)).status).toBe(200);
    expect((await get<VisitDetail>(`/visits/${first}`, me)).scheduledStart.time).toBe("11:00");
    expect((await send(`/visits/${first}`, "PATCH", { staffId: ben }, me)).status).toBe(400);

    const bens = (await (await send("/visits", "POST", { clientId, authorizationId: authId, staffId: ben, day: inDays(1, start), start: "09:00", end: "10:00", location: "home" })).json()) as VisitDetail;
    expect((await send(`/visits/${bens.id}`, "PATCH", { start: "13:00", end: "14:00" }, me)).status).toBe(404);
    expect((await send(`/visits/${bens.id}`, "PATCH", { status: "cancelled", cancelReason: "Not mine" }, me)).status).toBe(404);

    expect((await send(`/visits/${first}`, "PATCH", { status: "cancelled", cancelReason: "Family away that week" }, me)).status).toBe(200);
    expect((await get<VisitDetail>(`/visits/${first}`, me)).status).toBe("cancelled");
    // The move touched 3 visits and the cancel 1, each with its own audit row.
    expect(await audits(carla, "update")).toBe(changes + 4);

    const later = await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute<{ id: string }>(sql`select id from app.visits where series_id = ${series.seriesId} and status = 'scheduled' order by scheduled_start limit 1`),
    );
    expect((await send(`/visits/${later[0]!.id}`, "PATCH", { staffId: ben })).status).toBe(200);
  });
});

describe("Availability (SCHED-03, SCHED-04)", () => {
  it("SCHED-03 the office sets a person's weekly hours, and booking outside them asks first", async () => {
    const week = { windows: [{ weekday: 2, starts: "08:00", ends: "12:00" }, { weekday: 2, starts: "13:00", ends: "17:00" }] };
    const set = await send(`/staff/${ana}/availability`, "PUT", week);
    expect(set.status).toBe(200);
    expect(((await set.json()) as StaffAvailability).windows).toEqual(week.windows);
    expect((await get<StaffAvailability>(`/staff/${ana}/availability`)).windows).toEqual(week.windows);
    const day = inDays(1, inDays(112, monday));
    const book = (start: string, end: string, extra: object = {}) =>
      send("/visits", "POST", { clientId, authorizationId: authId, staffId: ana, day, start, end, location: "home", ...extra });
    expect((await book("08:30", "09:30")).status).toBe(201);
    const outside = await book("11:30", "12:30");
    expect(outside.status).toBe(409);
    expect(((await outside.json()) as { error: { message: string } }).error.message).toBe("This is outside the hours Anaïs Villaseñor can work.");
    expect((await book("11:30", "12:30", { acknowledge: true })).status).toBe(201);
    // A series counts the visits outside them.
    const s = await series({ day: inDays(1, inDays(119, monday)), weekdays: [2, 3], count: 2 });
    expect(((await s.json()) as { error: { message: string } }).error.message).toContain("1 visit is outside the hours Anaïs Villaseñor can work.");
  });

  it("SCHED-03 a person sets their own hours, and refuses a stretch that ends before it starts", async () => {
    const mine = await send("/me/availability", "PUT", { windows: [{ weekday: 5, starts: "09:00", ends: "15:00" }] }, asStaff(ben));
    expect(mine.status).toBe(200);
    expect((await get<StaffAvailability>("/me/availability", asStaff(ben))).windows).toEqual([{ weekday: 5, starts: "09:00", ends: "15:00" }]);
    expect((await send("/me/availability", "PUT", { windows: [{ weekday: 5, starts: "15:00", ends: "09:00" }] }, asStaff(ben))).status).toBe(400);
    // Someone else's week is the office's.
    expect((await send(`/staff/${ana}/availability`, "PUT", { windows: [] }, asStaff(ben))).status).toBe(403);
  });

  it("SCHED-04 a client's suiting times and times to avoid ask first, and the profile reads them", async () => {
    await send("/me/availability", "PUT", { windows: [] }, asStaff(ben));
    const week = { windows: [{ kind: "suits", weekday: 3, starts: "14:00", ends: "18:00" }, { kind: "avoid", weekday: 3, starts: "16:00", ends: "17:00" }] };
    expect((await send(`/clients/${clientId}/availability`, "PUT", week)).status).toBe(200);
    expect((await get<ClientAvailability>(`/clients/${clientId}/availability`)).windows).toEqual(week.windows);
    // The booking form shows them under the individual, before it asks first; on the agency's clock, the zone is not named.
    const options = await get<VisitOptions>("/visits/options");
    expect(options.clients.find((c) => c.id === clientId)!.times).toEqual(week.windows);
    expect(options.timesZone).toBeNull();
    // A reader on another clock is told the times are on the agency's.
    const away = await get<VisitOptions>("/visits/options", { "x-time-zone": "America/New_York" });
    expect(away.timesZone).toBe("America/Los_Angeles");
    const day = inDays(2, inDays(126, monday));
    const book = (start: string, end: string) => send("/visits", "POST", { clientId, authorizationId: authId, staffId: ben, day, start, end, location: "home" });
    expect((await book("14:00", "15:00")).status).toBe(201);
    const avoid = await book("16:30", "18:30");
    expect(((await avoid.json()) as { error: { message: string } }).error.message).toBe("This is outside the times that suit the individual. The individual asked to avoid this time.");
    // A consultant reads a client but does not change their times.
    expect((await send(`/clients/${clientId}/availability`, "PUT", { windows: [] }, asStaff(ben))).status).toBe(403);
    expect((await send(`/clients/${clientId}/availability`, "PUT", { windows: [{ kind: "maybe", weekday: 1, starts: "09:00", ends: "10:00" }] })).status).toBe(400);
  });
});
