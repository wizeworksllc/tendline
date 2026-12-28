// VISIT-31 (D-153): the month's usage. Synthetic people only.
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

describe("VISIT-31 D-153 the month's usage", () => {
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
    expect(await asked.text()).toContain(`1 hour is authorized for March ${YEAR}. 2 would be scheduled with this visit.`);
    expect((await send("/visits", "POST", { ...visit, acknowledge: true })).status).toBe(201);
  });
});
