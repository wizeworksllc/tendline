// PLAT-07: what may be booked on a holiday. Each holiday is crisis only or
// closed, and the agency can turn crisis visits on holidays off. Booking
// something the day does not allow asks first. Synthetic people only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import type { AgencyRules, ClientDetail, FacilityList, HolidaysPage, RegionalCenterDetail, RegionalCenterSummary, StaffDetail } from "@tendline/contracts";
import { createApp } from "../src/app.ts";

let t: TestDatabase;
const host = "app.demo.localhost";
const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true });
const call = (path: string, init?: RequestInit, as = host) =>
  app().request(`http://x/api/v1${path}`, { ...init, headers: { host: as, "content-type": "application/json", ...init?.headers } });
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

let tenantId: string;
let clientId: string;
let crisisAuth: string;
let fbsAuth: string;
let consultant: string;

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({
    ownerUrl: t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner"),
    tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)),
    withLocalDomains: true,
  });
  tenantId = (await resolveTenant(t.app.db, host))!.tenantId;
  // The imported holidays fall on fixed dates; these tests add their own.
  await withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`delete from app.holidays`));
  const centers = (await get<{ items: RegionalCenterSummary[] }>("/settings/regional-centers")).items;
  const center = await get<RegionalCenterDetail>(`/settings/regional-centers/${centers[0]!.id}`);
  const crisis = center.services.find((s) => s.kind === "crisis")!;
  const fbs = center.services.find((s) => s.kind === "fbs")!;
  clientId = ((await (
    await send("/clients", "POST", { firstName: "Ops", lastName: "Fixture", dob: "2012-05-05", regionalCenterId: center.id, services: ["crisis", "fbs"], uci: "7200001" })
  ).json()) as ClientDetail).id;
  const auth = async (vendorServiceId: string, number: string) =>
    ((await (
      await send(`/clients/${clientId}/authorizations`, "POST", { vendorServiceId, number, startDate: inDays(-10), endDate: inDays(80), unitsAuthorized: 400 })
    ).json()) as ClientDetail).authorizations.find((a) => a.number === number)!.id;
  crisisAuth = await auth(crisis.id, "OPS-C");
  fbsAuth = await auth(fbs.id, "OPS-F");
  consultant = ((await (
    await send("/staff", "POST", { name: "Lupe Fixture", email: "lupe.fixture@demo.example.test", roles: ["consultant"], title: "Consultant", region: "North", languages: ["en", "es"] })
  ).json()) as StaffDetail).id;
});
afterAll(async () => {
  await t?.drop();
});

const book = (authorizationId: string, day: string, start: string, extra: object = {}) =>
  send("/visits", "POST", { clientId, authorizationId, staffId: consultant, day, start, end: `${start.slice(0, 2)}:45`, location: "home", ...extra });

describe("Holidays (PLAT-07)", () => {
  const rules = (body: object) => send("/settings/rules", "PATCH", body);

  it("PLAT-07 a crisis-only holiday takes crisis visits and asks first for anything else", async () => {
    const day = inDays(20);
    const added = await send("/settings/holidays", "POST", { day, name: "Fixture Day" });
    expect(added.status).toBe(201);
    const page = (await added.json()) as HolidaysPage;
    expect(page.rules.holidayCrisisVisits).toBe(true);
    expect(page.holidays.find((h) => h.day === day)).toMatchObject({ policy: "crisis_only", visits: 0, notAllowed: 0 });

    expect((await book(crisisAuth, day, "09:00")).status).toBe(201);
    const fbs = await book(fbsAuth, day, "11:00");
    expect(fbs.status).toBe(409);
    expect(await fbs.json()).toEqual({ error: { code: "NEEDS_OK", message: "Fixture Day is a holiday. The agency books only crisis visits that day." } });
    expect((await book(fbsAuth, day, "11:00", { acknowledge: true })).status).toBe(201);

    const after = (await get<HolidaysPage>(`/settings/holidays?year=${day.slice(0, 4)}`)).holidays.find((h) => h.day === day)!;
    expect(after).toMatchObject({ visits: 2, notAllowed: 1 });
  });

  it("PLAT-07 a closed holiday, or crisis visits turned off, asks first for every visit", async () => {
    const day = inDays(21);
    const page = (await (await send("/settings/holidays", "POST", { day, name: "Closed Fixture", policy: "closed" })).json()) as HolidaysPage;
    expect(page.holidays.find((h) => h.day === day)?.policy).toBe("closed");
    const closed = await book(crisisAuth, day, "09:00");
    expect(closed.status).toBe(409);
    expect(((await closed.json()) as { error: { message: string } }).error.message).toBe("Closed Fixture is a holiday. The agency is closed that day.");

    const crisisDay = inDays(20);
    expect(((await (await rules({ holidayCrisisVisits: false })).json()) as AgencyRules).holidayCrisisVisits).toBe(false);
    expect((await book(crisisAuth, crisisDay, "13:00")).status).toBe(409);
    const off = (await get<HolidaysPage>(`/settings/holidays?year=${crisisDay.slice(0, 4)}`)).holidays.find((h) => h.day === crisisDay)!;
    // Off: the crisis visit booked earlier is not allowed either.
    expect(off).toMatchObject({ policy: "crisis_only", visits: 2, notAllowed: 2 });
    expect((await rules({ holidayCrisisVisits: "no" })).status).toBe(400);
    await rules({ holidayCrisisVisits: true });
  });

  it("PLAT-07 changes a later holiday's policy, and refuses one it does not know", async () => {
    const day = inDays(22);
    const page = (await (await send("/settings/holidays", "POST", { day, name: "Moving Fixture" })).json()) as HolidaysPage;
    const id = page.holidays.find((h) => h.day === day)!.id;
    const changed = (await (await send(`/settings/holidays/${id}`, "PATCH", { policy: "closed" })).json()) as HolidaysPage;
    expect(changed.holidays.find((h) => h.id === id)?.policy).toBe("closed");
    expect((await send(`/settings/holidays/${id}`, "PATCH", { policy: "open" })).status).toBe(400);
    // A consultant does not change holidays.
    expect((await send(`/settings/holidays/${id}`, "PATCH", { policy: "crisis_only" }, asStaff(consultant))).status).toBe(403);
  });

  it("PLAT-07 a facility session is never a crisis visit, so any holiday asks first", async () => {
    const day = inDays(23);
    await send("/settings/holidays", "POST", { day, name: "Session Fixture" });
    const list = (await (
      await send("/settings/facilities", "POST", { name: "Holiday Fixture Home", type: "group_home", addressLine: "10 Fake Lane", city: "Fresno", zip: "93721" })
    ).json()) as FacilityList;
    const facilityId = list.items.find((f) => f.name === "Holiday Fixture Home")!.id;
    const session = (extra: object = {}) =>
      send("/facility-sessions", "POST", { facilityId, staffId: consultant, service: "training", topic: "Calm-down corner", day, start: "13:00", end: "14:00", ...extra });
    const asked = await session();
    expect(asked.status).toBe(409);
    expect(((await asked.json()) as { error: { code: string; message: string } }).error).toEqual({
      code: "NEEDS_OK",
      message: "Session Fixture is a holiday. The agency books only crisis visits that day.",
    });
    expect((await session({ acknowledge: true })).status).toBe(201);
  });
});
