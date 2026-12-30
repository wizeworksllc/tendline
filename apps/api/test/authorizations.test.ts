// AUTH-08 (D-171): every authorization in one list. Synthetic people only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import { authorizationMark, pickAuthorizations, type AuthorizationDetail, type AuthorizationList, type ClientDetail, type NavCounts, type RegionalCenterDetail, type RegionalCenterSummary, type StaffDetail, type StaffRole } from "@tendline/contracts";
import { createApp } from "../src/app.ts";

let t: TestDatabase;
let tenantId: string;
const send = (path: string, staff?: string, method = "GET", body?: object) =>
  createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true }).request(`http://x/api/v1${path}`, {
    method,
    headers: { host: "app.demo.localhost", "content-type": "application/json", ...(staff ? { "x-tendline-dev-staff": staff } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
const post = (path: string, body: object) => send(path, undefined, "POST", body);
const json = async <T>(res: Response | Promise<Response>) => (await (await res).json()) as T;
const run = <T extends Record<string, unknown>>(q: ReturnType<typeof sql>) => withTenant(t.app.db, { tenantId }, (tx) => tx.execute<T>(q));
const inDays = (n: number) => {
  const d = new Date(`${new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" })}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const list = (staff?: string) => json<AuthorizationList>(send("/authorizations", staff));
const one = (id: string, staff?: string) => json<AuthorizationDetail>(send(`/authorizations/${id}`, staff));
const numbers = (l: AuthorizationList) => l.items.map((a) => a.number);
const people: Partial<Record<StaffRole, string>> = {};
let service: string;
let other: string;
let ana: string;
let ben: string;
const ids: Record<string, string> = {};

async function authorize(client: string, svc: string, number: string, days: [number, number], used = 0) {
  const body = { vendorServiceId: svc, number, startDate: inDays(days[0]), endDate: inDays(days[1]), unitsAuthorized: 40 };
  const detail = await json<ClientDetail>(post(`/clients/${client}/authorizations`, body));
  ids[number] = detail.authorizations.find((a) => a.number === number)!.id;
  if (used) await run(sql`update app.authorizations set units_used = ${used} where id = ${ids[number]}`);
}
const visit = (number: string, client: string, day: number, status: string, hours: number) => {
  const start = sql`${`${inDays(day)} 09:00`}::timestamp::timestamptz`;
  const end = sql`${start} + make_interval(hours => ${hours}::int)`;
  const seen = status !== "scheduled";
  return run(sql`insert into app.visits (authorization_id, client_id, staff_id, scheduled_start, scheduled_end, status, location_type, check_in_at, check_out_at, units)
    values (${ids[number]}, ${client}, ${people.consultant}, ${start}, ${end}, ${status}, 'home', ${seen ? start : sql`null`}, ${seen ? end : sql`null`}, ${seen ? hours : null})`);
};

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({
    ownerUrl: t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner"),
    tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)),
    withLocalDomains: true,
  });
  tenantId = (await resolveTenant(t.app.db, "app.demo.localhost"))!.tenantId;
  for (const role of ["owner", "operations", "billing", "bcba", "consultant", "crisis"] as const)
    people[role] = (await json<StaffDetail>(post("/staff", { name: `Fixture ${role}`, email: `${role}.auth@demo.example.test`, roles: [role], title: "Fixture" }))).id;
  const center = (await json<{ items: RegionalCenterSummary[] }>(send("/settings/regional-centers"))).items[0]!.id;
  // These authorizations write units for all the dates (D-153). The month's units are in usage.test.ts (D-177).
  expect((await send(`/settings/regional-centers/${center}`, undefined, "PATCH", { unitsPeriod: "total" })).status).toBe(200);
  const add = async (name: string, serviceCode: string) =>
    (await json<RegionalCenterDetail>(post(`/settings/regional-centers/${center}/services`, { name, vendorNumber: "PX9", serviceCode, unit: "hour", kind: "fbs", rateCents: 9000, effectiveFrom: "2026-01-01" }))).services.find((s) => s.serviceCode === serviceCode)!.id;
  service = await add("Focus Based Services", "ABC10");
  other = await add("Supervision", "ABC11");
  const client = async (firstName: string, lastName: string, bcbaId: string | null) => {
    const body = { firstName, lastName, dob: "2012-04-02", regionalCenterId: center, services: ["fbs"], ...(bcbaId ? { bcbaId } : {}) };
    const res = await post("/clients", body);
    expect(res.status, await res.clone().text()).toBe(201);
    return (await json<ClientDetail>(res)).id;
  };
  ana = await client("Ana", "Fixture", people.bcba!);
  ben = await client("Ben", "Fixture", null);
  await authorize(ana, service, "ENDS-10", [-100, 10], 5);
  await authorize(ana, other, "FINE-200", [-10, 200], 32);
  await authorize(ben, service, "LOW-90", [-90, 90], 33);
  await authorize(ben, other, "OVER-5", [-200, -5]);
});
afterAll(async () => {
  await t?.drop();
});

describe("AUTH-08 the list of authorizations", () => {
  it("AUTH-08 AUTH-04 lists every one, what ends first on top, and marks what ends soon and what runs low", async () => {
    const l = await list();
    expect(numbers(l)).toEqual(["OVER-5", "ENDS-10", "LOW-90", "FINE-200"]);
    // Exactly a fifth left (FINE-200) is not low yet.
    expect(l.items.map((a) => authorizationMark(a, l.today))).toEqual(["ended", "ending", "low", "in_effect"]);
    expect(numbers({ ...l, items: pickAuthorizations(l.items, {}) })).toEqual(["ENDS-10", "LOW-90", "FINE-200"]);
    expect(pickAuthorizations(l.items, { view: "all" })).toHaveLength(4);
  });

  it("AUTH-08 a BCBA has their own individuals, Billing has all, and a consultant and the crisis line are refused", async () => {
    expect(numbers(await list(people.bcba))).toEqual(["ENDS-10", "FINE-200"]);
    expect(numbers(await list(people.billing))).toHaveLength(4);
    for (const role of ["consultant", "crisis"] as const)
      for (const path of ["/authorizations", "/authorizations/export", `/authorizations/${ids["ENDS-10"]}`]) expect((await send(path, people[role])).status, `${role} ${path}`).toBe(403);
    expect((await send(`/authorizations/${ids["LOW-90"]}`, people.bcba)).status).toBe(404);
    expect((await send("/authorizations/not-an-id")).status).toBe(404);
  });

  it("AUTH-03 AUTH-08 one shows the units visits hold that are not approved yet, and its newest visits", async () => {
    await visit("ENDS-10", ana, -3, "approved", 5);
    await visit("ENDS-10", ana, -2, "submitted", 3);
    await visit("ENDS-10", ana, 2, "scheduled", 2);
    const d = await one(ids["ENDS-10"]!);
    expect([d.authorization.unitsUsed, d.unitsBooked, d.visits!.total]).toEqual([5, 5, 3]);
    expect(d.visits!.newest.map((v) => [v.start.day, v.units, v.status])).toEqual([[inDays(2), 2, "scheduled"], [inDays(-2), 3, "submitted"], [inDays(-3), 5, "approved"]]);
    // Billing does not see visits.
    expect((await one(ids["ENDS-10"]!, people.billing)).visits).toBeNull();
  });

  it("NAV-06 AUTH-08 the sidebar counts what ends soon or runs low until somebody asks, and gives Billing no number", async () => {
    const count = async (staff?: string) => (await json<NavCounts>(send("/me/nav-counts", staff))).authorizations;
    expect([await count(people.operations), await count(people.bcba), await count(people.billing), await count(people.consultant)]).toEqual([2, 1, undefined, undefined]);
    expect((await post(`/clients/${ben}/authorizations/${ids["LOW-90"]}/renewal`, {})).status).toBe(200);
    expect(await count(people.operations)).toBe(1);
    const l = await list();
    expect(numbers({ ...l, items: pickAuthorizations(l.items, { view: "requested" }) })).toEqual(["LOW-90"]);
  });

  it("AUTH-07 AUTH-08 new terms take the old version's place, and its ID opens the newest one with every visit", async () => {
    const old = ids["ENDS-10"]!;
    expect((await post(`/clients/${ana}/authorizations/${old}/versions`, { number: "ENDS-10B", startDate: inDays(-100), endDate: inDays(60), unitsAuthorized: 60 })).status).toBe(201);
    const l = await list();
    expect(numbers(l)).toContain("ENDS-10B");
    expect(numbers(l)).not.toContain("ENDS-10");
    const d = await one(old);
    expect([d.row.number, d.authorization.version, d.visits!.total]).toEqual(["ENDS-10B", 2, 3]);
  });

  it("AUTH-08 PLAT-03 the spreadsheet has the filters on screen, and the views and the export are in the audit log", async () => {
    const res = await send("/authorizations/export?view=ended");
    const lines = (await res.text()).trim().split("\r\n");
    expect(lines).toHaveLength(2);
    expect(lines[1]).toContain("OVER-5");
    const rows = await run<{ action: string }>(sql`select distinct action from app.audit_events where entity = 'authorization' and action in ('view', 'export') order by action`);
    expect(rows.map((r) => r.action)).toEqual(["export", "view"]);
  });
});
