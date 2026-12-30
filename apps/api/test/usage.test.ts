// VISIT-31 (D-153, D-177): the month's usage. Synthetic people only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import type { ClientDetail, RegionalCenterDetail, RegionalCenterSummary, StaffDetail, StaffRole, UsageDetail, UsageMonth } from "@tendline/contracts";
import { createApp } from "../src/app.ts";

let t: TestDatabase;
const send = (path: string, method = "GET", body?: object, staff?: string) =>
  createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true }).request(`http://x/api/v1${path}`, {
    method,
    headers: { host: "app.demo.localhost", "content-type": "application/json", ...(staff ? { "x-tendline-dev-staff": staff } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
const json = async <T>(res: Response | Promise<Response>) => (await (await res).json()) as T;
const run = <T extends Record<string, unknown>>(q: ReturnType<typeof sql>) => withTenant(t.app.db, { tenantId }, (tx) => tx.execute<T>(q));

// A year that is always ahead, so no test depends on the day it runs.
const YEAR = new Date().getUTCFullYear() + 1;
const MONTH = `${YEAR}-03`;

let tenantId: string;
let centerId: string;
let regular: string;
let supervisor: string;
let cam: string;
let noa: string;
let bea: string;
let owner: string;
let ana: string;
let ben: string;
/** Authorization IDs. */
let anaRegular: string;
let anaSupervisor: string;
let benSupervisor: string;

async function addVisit(auth: string, client: string, staff: string, day: string, status: string, hours = 2) {
  const start = sql`${`${day} 09:00`}::timestamptz`;
  const seen = !["scheduled", "cancelled", "missed"].includes(status);
  await run(sql`insert into app.visits (authorization_id, client_id, staff_id, scheduled_start, scheduled_end, status, location_type, cancel_reason, missed_reason, check_in_at, check_out_at, units)
    values (${auth}, ${client}, ${staff}, ${start}, ${start} + make_interval(hours => ${hours}::int), ${status}, 'home', ${status === "cancelled" ? "Rain" : null}, ${status === "missed" ? "not_home" : null},
      ${seen ? start : sql`null`}, ${seen ? sql`${start} + make_interval(hours => ${hours}::int)` : sql`null`}, ${seen ? hours : null})`);
}
const authorize = async (client: string, service: string, number: string, units: number) =>
  (await json<ClientDetail>(send(`/clients/${client}/authorizations`, "POST", { vendorServiceId: service, number, startDate: `${YEAR}-01-01`, endDate: `${YEAR}-12-31`, unitsAuthorized: units }))).authorizations.find((a) => a.number === number)!.id;
const month = (path = "/usage", staff?: string) => json<UsageMonth>(send(`${path}?month=${MONTH}`, "GET", undefined, staff));
const find = (m: UsageMonth, id: string) => m.rows.find((r) => r.id === id);

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({
    ownerUrl: t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner"),
    tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)),
    withLocalDomains: true,
  });
  tenantId = (await resolveTenant(t.app.db, "app.demo.localhost"))!.tenantId;
  const person = async (name: string, role: StaffRole) =>
    (await json<StaffDetail>(send("/staff", "POST", { name, email: `${name.toLowerCase().replace(/ /g, ".")}@demo.example.test`, roles: [role], title: "Fixture" }))).id;
  cam = await person("Cam Consultant", "consultant");
  noa = await person("Noa Consultant", "consultant");
  bea = await person("Bea Supervisor", "bcba");
  owner = await person("Oda Owner", "owner");
  centerId = (await json<{ items: RegionalCenterSummary[] }>(send("/settings/regional-centers"))).items[0]!.id;
  // D-153 first: a center that writes units for all the dates. D-177 below sets it to each month.
  expect((await send(`/settings/regional-centers/${centerId}`, "PATCH", { unitsPeriod: "total" })).status).toBe(200);
  const service = async (name: string, serviceCode: string) => {
    const center = await json<RegionalCenterDetail>(send(`/settings/regional-centers/${centerId}/services`, "POST", { name, vendorNumber: "PX9", serviceCode, unit: "hour", kind: "fbs", rateCents: 9000, effectiveFrom: `${YEAR - 1}-01-01` }));
    return center.services.find((s) => s.serviceCode === serviceCode)!.id;
  };
  regular = await service("Focus Based Services", "ABC10");
  supervisor = await service("Focus Based Services", "ABC11");
  const client = async (firstName: string) => (await json<ClientDetail>(send("/clients", "POST", { firstName, lastName: "Fixture", dob: "2012-03-03", regionalCenterId: centerId, services: ["fbs"] }))).id;
  ana = await client("Ana");
  ben = await client("Ben");
  anaRegular = await authorize(ana, regular, "55500301", 240);
  anaSupervisor = await authorize(ana, supervisor, "55500302", 24);
  benSupervisor = await authorize(ben, supervisor, "55500303", 12);

  // March, 20 hours authorized: 18 scheduled, of them 8 done, 6 submitted and 4 approved.
  for (const d of ["10", "11", "12", "13", "14"]) await addVisit(anaRegular, ana, cam, `${MONTH}-${d}`, "scheduled");
  await addVisit(anaRegular, ana, cam, `${MONTH}-02`, "approved");
  await addVisit(anaRegular, ana, cam, `${MONTH}-03`, "billed");
  await addVisit(anaRegular, ana, noa, `${MONTH}-04`, "submitted");
  await addVisit(anaRegular, ana, cam, `${MONTH}-05`, "sent_back");
  await addVisit(anaRegular, ana, cam, `${MONTH}-06`, "cancelled");
  await addVisit(anaRegular, ana, cam, `${MONTH}-07`, "missed");
  await addVisit(anaRegular, ana, cam, `${YEAR}-04-02`, "scheduled");
  await addVisit(anaSupervisor, ana, bea, `${MONTH}-08`, "scheduled", 3);
}, 120_000);
afterAll(() => t?.drop());

describe("VISIT-31 D-153 the month's usage, units for all the dates", () => {
  it("counts each visit once in every step it reached, against the total divided by the months", async () => {
    const row = find(await month(), anaRegular)!;
    expect(row.numbers).toEqual({ authorized: 20, scheduled: 18, completed: 8, used: 6, approved: 4 });
    expect(row).toMatchObject({ result: "short", gap: 2, service: { code: "ABC10", unit: "hour" }, who: "consultant" });
    expect(row.staff.map((s) => s.name)).toEqual(["Cam Consultant", "Noa Consultant"]);
  });

  it("goes over above the target", async () => {
    expect(find(await month(), anaSupervisor)).toMatchObject({ numbers: { authorized: 2, scheduled: 3 }, result: "over", gap: 1 });
  });

  it("puts a service a BCBA does with the supervisors, before its first visit is booked too", async () => {
    const m = await month();
    expect(find(m, anaSupervisor)!.who).toBe("supervisor");
    expect(find(m, benSupervisor)).toMatchObject({ who: "supervisor", staff: [], result: "short", gap: 1 });
  });

  it("VISIT-31 D-156 the logs follow whose hours the tiles show, in the office and for a consultant", async () => {
    await addVisit(anaSupervisor, ana, bea, `${YEAR}-05-04`, "submitted");
    await addVisit(anaRegular, ana, cam, `${YEAR}-05-05`, "submitted");
    // One visit by a supervisor among a consultant's: the month stays the consultants'.
    await addVisit(anaRegular, ana, cam, `${YEAR}-05-06`, "submitted");
    await addVisit(anaRegular, ana, bea, `${YEAR}-05-07`, "submitted");
    const logs = async (path: string, who: string, staff?: string) => (await json<{ total: number }>(send(`${path}?view=all&month=${YEAR}-05${who}`, "GET", undefined, staff))).total;
    expect(await logs("/approvals", "")).toBe(4);
    expect(await logs("/approvals", "&who=supervisor")).toBe(1);
    expect(await logs("/approvals", "&who=consultant")).toBe(3);
    expect(await logs("/approvals", "&who=nobody")).toBe(4);
    // D-157: the office lists the approved ones, however they were approved.
    await addVisit(anaRegular, ana, cam, `${YEAR}-05-08`, "approved");
    const approved = await json<{ total: number; counts: { approved: number } }>(send(`/approvals?view=approved&month=${YEAR}-05`));
    expect([approved.total, approved.counts.approved]).toEqual([1, 1]);
    expect(await logs("/me/service-logs", "&who=consultant", cam)).toBe(3);
    expect(await logs("/me/service-logs", "&who=supervisor", cam)).toBe(0);
  });

  it("puts what is short first", async () => {
    const order = (await month()).rows.map((r) => r.result);
    expect(order).toEqual([...order].sort((a, b) => ["short", "over", "on_track"].indexOf(a) - ["short", "over", "on_track"].indexOf(b)));
  });

  it("never says money", async () => {
    expect(JSON.stringify(await month())).not.toMatch(/cents|rate/i);
  });

  it("shows a consultant their own individuals only, with the visits others do for them", async () => {
    const mine = await month("/me/usage", cam);
    expect(mine.rows.map((r) => r.id).sort()).toEqual([anaRegular, anaSupervisor].sort());
    expect(find(mine, anaRegular)!.numbers.scheduled).toBe(18);
    expect(find(mine, anaSupervisor)!.who).toBe("supervisor");
    expect((await send("/usage", "GET", undefined, cam)).status).toBe(403);
    expect((await send(`/usage/${anaRegular}`, "GET", undefined, cam)).status).toBe(403);
    expect((await send(`/me/usage/${benSupervisor}`, "GET", undefined, cam)).status).toBe(404);
    expect((await send(`/me/usage/${anaRegular}`, "GET", undefined, cam)).status).toBe(200);
    expect((await send("/usage", "GET", undefined, owner)).status).toBe(200);
  });

  it("shows one authorization month by month", async () => {
    const d = await json<UsageDetail>(send(`/usage/${anaRegular}?month=${MONTH}`));
    expect(d.authorization).toMatchObject({ number: "55500301", units: 240, months: 12, perMonth: 20 });
    expect(d.months.map((m) => [m.month, m.gap])).toEqual([[`${YEAR}-01`, 20], [`${YEAR}-02`, 20], [MONTH, 2]]);
  });

  it("counts on after the terms change, against the new ones", async () => {
    const changed = await json<ClientDetail>(send(`/clients/${ana}/authorizations/${anaRegular}/versions`, "POST", { number: "55500301", startDate: `${YEAR}-01-01`, endDate: `${YEAR}-12-31`, unitsAuthorized: 216 }));
    const now = changed.authorizations.find((a) => a.number === "55500301" && a.status !== "ended")!.id;
    const m = await month();
    expect(find(m, anaRegular)).toBeUndefined();
    expect(find(m, now)).toMatchObject({ numbers: { authorized: 18, scheduled: 18 }, result: "on_track", gap: 0 });
  });

  it("asks before a visit takes the month over what is authorized, and books it once told to", async () => {
    const visit = { clientId: ben, authorizationId: benSupervisor, staffId: bea, day: `${MONTH}-17`, start: "09:00", end: "11:00", location: "home" };
    const asked = await send("/visits", "POST", visit);
    expect(asked.status).toBe(409);
    expect(await asked.text()).toContain(`1 hour is approved for March ${YEAR}. 2 would be scheduled with this visit.`);
    expect((await send("/visits", "POST", { ...visit, acknowledge: true })).status).toBe(201);
  });
});

describe("VISIT-31 AUTH-03 D-177 units for each month", () => {
  let cy: string;
  let cyAuth: string;
  let cyPart: string;
  beforeAll(async () => {
    expect((await send(`/settings/regional-centers/${centerId}`, "PATCH", { unitsPeriod: "month" })).status).toBe(200);
    cy = (await json<ClientDetail>(send("/clients", "POST", { firstName: "Cy", lastName: "Fixture", dob: "2013-04-04", regionalCenterId: centerId, services: ["fbs"] }))).id;
    cyAuth = await authorize(cy, regular, "55500310", 10);
    // Starts on the 17th: the month still gets all 6 hours.
    cyPart = (await json<ClientDetail>(send(`/clients/${cy}/authorizations`, "POST", { vendorServiceId: supervisor, number: "55500311", startDate: `${MONTH}-17`, endDate: `${YEAR}-06-14`, unitsAuthorized: 6 }))).authorizations.find((a) => a.number === "55500311")!.id;
    await addVisit(cyAuth, cy, cam, `${MONTH}-02`, "approved", 3);
    await addVisit(cyAuth, cy, cam, `${MONTH}-03`, "billed", 2);
    await addVisit(cyAuth, cy, cam, `${MONTH}-04`, "submitted", 2);
    await addVisit(cyAuth, cy, cam, `${YEAR}-04-01`, "approved", 1);
  });

  it("gives every month all of the units, a month the dates cover only in part too", async () => {
    const m = await month();
    expect(find(m, cyAuth)!.numbers.authorized).toBe(10);
    expect(find(m, cyPart)!.numbers.authorized).toBe(6);
    const d = await json<UsageDetail>(send(`/usage/${cyAuth}?month=${MONTH}`));
    expect(d.authorization).toMatchObject({ units: 10, unitsPeriod: "month", perMonth: 10 });
    expect(d.months.map((x) => x.numbers.authorized)).toEqual([10, 10, 10]);
  });

  it("counts the units used and left in the month asked, over approved and billed visits", async () => {
    const [x] = await run<{ used: string; left: string; april: string; may: string; outside: string }>(sql`select app.units_used(${cyAuth}, ${MONTH}) as used,
      app.units_for_month(${cyAuth}, ${MONTH}) - app.units_used(${cyAuth}, ${MONTH}) as left, app.units_used(${cyAuth}, ${`${YEAR}-04`}) as april,
      app.units_for_month(${cyAuth}, ${`${YEAR}-05`}) as may, app.units_for_month(${cyAuth}, ${`${YEAR + 1}-01`}) as outside`);
    expect([Number(x!.used), Number(x!.left), Number(x!.april), Number(x!.may), Number(x!.outside)]).toEqual([5, 5, 1, 10, 0]);
  });

  it("names how the units are written on the authorization", async () => {
    const detail = await json<ClientDetail>(send(`/clients/${cy}`));
    expect(detail.authorizations.find((a) => a.id === cyAuth)).toMatchObject({ unitsAuthorized: 10, unitsPeriod: "month" });
  });

  it("AUTH-05 asks before a visit takes its month over, and books it once told to", async () => {
    const visit = { clientId: cy, authorizationId: cyAuth, staffId: cam, day: `${MONTH}-20`, start: "09:00", end: "13:00", location: "home" };
    const asked = await send("/visits", "POST", visit);
    expect(asked.status).toBe(409);
    const words = await asked.text();
    expect(words).toContain(`10 hours are approved for March ${YEAR}. 11 would be scheduled with this visit.`);
    // The month's question says it once, so the old warning about units left on the authorization is not added to it.
    expect(words).not.toContain("has only");
    // The same visit in May fits: May has all 10 hours.
    expect((await send("/visits", "POST", { ...visit, day: `${YEAR}-05-20` })).status).toBe(201);
  });

  it("AUTH-07 refuses new terms under the units already used this month, not under all of them", async () => {
    const [now] = await run<{ first: string; day: string; end: string }>(sql`select date_trunc('month', current_date)::date::text as first, current_date::text as day,
      (date_trunc('month', current_date) + interval '6 months' - interval '1 day')::date::text as end`);
    const dee = (await json<ClientDetail>(send("/clients", "POST", { firstName: "Dee", lastName: "Fixture", dob: "2014-05-05", regionalCenterId: centerId, services: ["fbs"] }))).id;
    const terms = { number: "55500320", startDate: now!.first, endDate: now!.end };
    const auth = (await json<ClientDetail>(send(`/clients/${dee}/authorizations`, "POST", { ...terms, vendorServiceId: regular, unitsAuthorized: 8 }))).authorizations[0]!.id;
    await addVisit(auth, dee, cam, now!.day, "approved", 3);
    await run(sql`update app.authorizations set units_used = 3 where id = ${auth}`);
    const under = await send(`/clients/${dee}/authorizations/${auth}/versions`, "POST", { ...terms, unitsAuthorized: 2 });
    expect(under.status).toBe(400);
    expect(await under.text()).toContain("Units must be at least 3, the units already used this month");
    expect((await send(`/clients/${dee}/authorizations/${auth}/versions`, "POST", { ...terms, unitsAuthorized: 4 })).status).toBe(201);
  });
});

describe("AUTH-01 AUTH-03 AUTH-05 D-178 approved units", () => {
  let eve: string;
  let auth: string;
  const add = (body: object) => send(`/clients/${eve}/authorizations`, "POST", { vendorServiceId: regular, number: "55500330", startDate: `${YEAR}-01-01`, endDate: `${YEAR}-12-31`, unitsAuthorized: 10, ...body });
  beforeAll(async () => {
    eve = (await json<ClientDetail>(send("/clients", "POST", { firstName: "Eve", lastName: "Fixture", dob: "2013-06-06", regionalCenterId: centerId, services: ["fbs"] }))).id;
  });

  it("AUTH-01 takes approved units up to the units authorized, and all of them when left out", async () => {
    const over = await add({ unitsApproved: 12 });
    expect(over.status).toBe(400);
    expect(await over.text()).toContain("Approved units can be at most the units authorized, 10");
    expect((await add({ unitsApproved: 0 })).status).toBe(400);
    const made = await json<ClientDetail>(add({ unitsApproved: 8 }));
    const a = made.authorizations.find((x) => x.number === "55500330")!;
    expect([a.unitsAuthorized, a.unitsApproved]).toEqual([10, 8]);
    auth = a.id;
    const other = await json<ClientDetail>(send(`/clients/${eve}/authorizations`, "POST", { vendorServiceId: supervisor, number: "55500331", startDate: `${YEAR}-01-01`, endDate: `${YEAR}-12-31`, unitsAuthorized: 6 }));
    expect(other.authorizations.find((x) => x.number === "55500331")!.unitsApproved).toBe(6);
  });

  it("AUTH-03 counts units left from the approved units", async () => {
    await addVisit(auth, eve, cam, `${MONTH}-02`, "approved", 3);
    const [x] = await run<{ left: string }>(sql`select app.units_for_month(${auth}, ${MONTH}) - app.units_used(${auth}, ${MONTH}) as left`);
    expect(Number(x!.left)).toBe(5);
  });

  it("AUTH-05 asks before a visit takes its month over the approved units, not the units authorized", async () => {
    const visit = { clientId: eve, authorizationId: auth, staffId: cam, day: `${MONTH}-20`, start: "09:00", end: "15:00", location: "home" };
    const asked = await send("/visits", "POST", visit);
    expect(asked.status).toBe(409);
    expect(await asked.text()).toContain(`8 hours are approved for March ${YEAR}. 9 would be scheduled with this visit.`);
  });

  it("AUTH-07 a change of the approved units alone is a new version", async () => {
    const changed = await send(`/clients/${eve}/authorizations/${auth}/versions`, "POST", { number: "55500330", startDate: `${YEAR}-01-01`, endDate: `${YEAR}-12-31`, unitsAuthorized: 10, unitsApproved: 10 });
    expect(changed.status).toBe(201);
    const now = (await json<ClientDetail>(changed)).authorizations.find((x) => x.number === "55500330" && x.status !== "ended")!;
    expect([now.version, now.unitsApproved]).toEqual([2, 10]);
  });
});
