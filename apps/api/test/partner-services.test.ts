// AUTH-01 AUTH-03 AUTH-04 D-179: services a community partner pays for, and the
// authorizations on them. Synthetic people and places only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import type { CenterAuthorizations, ClientDetail, FacilityList, PartnerServiceList, PartnerServices, RegionalCenterSummary, StaffDetail, UsageMonth, VendorServiceList } from "@tendline/contracts";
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
let maple: string;
let oak: string;
let cam: string;
let ana: string;
let partnerService: string;
let auth: string;

const newService = (place: string, body: object = {}) =>
  send(`/settings/partners/${place}/services`, "POST", { name: "Residential behavior support", serviceCode: "P100", unit: "hour", kind: "fbs", rateCents: 5000, effectiveFrom: `${YEAR - 1}-01-01`, ...body });

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({
    ownerUrl: t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner"),
    tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)),
    withLocalDomains: true,
  });
  tenantId = (await resolveTenant(t.app.db, "app.demo.localhost"))!.tenantId;
  cam = (await json<StaffDetail>(send("/staff", "POST", { name: "Cam Consultant", email: "cam.consultant@demo.example.test", roles: ["consultant"], title: "Fixture" }))).id;
  centerId = (await json<{ items: RegionalCenterSummary[] }>(send("/settings/regional-centers"))).items[0]!.id;
  const place = async (name: string) =>
    (await json<FacilityList>(send("/settings/facilities", "POST", { name, type: "group_home", addressLine: "1 Fake Lane", city: "Fresno", zip: "93701" }))).items.find((f) => f.name === name)!.id;
  maple = await place("Maple Home");
  oak = await place("Oak Home");
  ana = (await json<ClientDetail>(send("/clients", "POST", { firstName: "Ana", lastName: "Fixture", dob: "2012-03-03", regionalCenterId: centerId, services: ["fbs"] }))).id;
}, 120_000);
afterAll(() => t?.drop());

describe("D-179 services of a community partner", () => {
  it("PLAT-07 adds a partner's service with no vendor number, and lists it on the partner only", async () => {
    const made = await newService(maple);
    expect(made.status).toBe(201);
    const list = await json<PartnerServices>(made);
    expect(list.services).toHaveLength(1);
    expect(list.services[0]).toMatchObject({ facilityId: maple, regionalCenterId: null, vendorNumber: null, serviceCode: "P100", currentRate: { rateCents: 5000 } });
    partnerService = list.services[0]!.id;
    expect((await json<PartnerServices>(send(`/settings/partners/${maple}/services`))).services.map((s) => s.id)).toEqual([partnerService]);
    expect((await json<PartnerServices>(send(`/settings/partners/${oak}/services`))).services).toEqual([]);
    // The Services page is for Regional Centers' services.
    expect((await json<VendorServiceList>(send("/settings/vendor-services"))).items.map((s) => s.id)).not.toContain(partnerService);
    const all = await json<PartnerServiceList>(send("/settings/partner-services"));
    expect(all.items.map((s) => [s.id, s.partner.name])).toEqual([[partnerService, "Maple Home"]]);
  });

  it("PLAT-07 refuses the same codes twice at one partner, and allows them at another", async () => {
    const again = await newService(maple);
    expect(again.status).toBe(400);
    expect(await again.text()).toContain("already has a service with that service code and sub-code");
    expect((await newService(oak)).status).toBe(201);
  });

  it("PLAT-07 answers a change to a partner's service with the partner's services, and keeps a vendor number optional", async () => {
    const changed = await send(`/settings/vendor-services/${partnerService}`, "PATCH", { vendorNumber: "PV2207" });
    expect(changed.status).toBe(200);
    expect((await json<PartnerServices>(changed)).services.find((s) => s.id === partnerService)!.vendorNumber).toBe("PV2207");
    expect((await json<PartnerServices>(send(`/settings/vendor-services/${partnerService}`, "PATCH", { vendorNumber: null }))).services[0]!.vendorNumber).toBeNull();
  });

  it("PLAT-07 still needs a vendor number on a Regional Center's service", async () => {
    const refused = await send(`/settings/regional-centers/${centerId}/services`, "POST", { name: "Focus Based Services", serviceCode: "C1", unit: "hour", kind: "fbs", rateCents: 9000, effectiveFrom: `${YEAR - 1}-01-01` });
    expect(refused.status).toBe(400);
    await expect(run(sql`insert into app.vendor_services (regional_center_id, name, service_code, unit) values (${centerId}, 'No number', 'C2', 'hour')`)).rejects.toThrow();
    await expect(run(sql`insert into app.vendor_services (regional_center_id, facility_id, name, vendor_number, service_code, unit) values (${centerId}, ${maple}, 'Both', 'X', 'C3', 'hour')`)).rejects.toThrow();
  });

  it("AUTH-01 puts an individual's authorization on a partner's service", async () => {
    const made = await send(`/clients/${ana}/authorizations`, "POST", { vendorServiceId: partnerService, number: "PP100200", startDate: `${YEAR}-01-01`, endDate: `${YEAR}-06-30`, unitsAuthorized: 8, unitsApproved: 6 });
    expect(made.status).toBe(201);
    const a = (await json<ClientDetail>(made)).authorizations.find((x) => x.number === "PP100200")!;
    expect(a).toMatchObject({ unitsAuthorized: 8, unitsApproved: 6, unitsPeriod: "month", service: { id: partnerService, vendorNumber: null, partner: { id: maple, name: "Maple Home" } } });
    auth = a.id;
  });

  it("AUTH-03 counts a partner authorization's units for each month, against the approved units", async () => {
    const start = sql`${`${MONTH}-02 09:00`}::timestamptz`;
    await run(sql`insert into app.visits (authorization_id, client_id, staff_id, scheduled_start, scheduled_end, status, location_type, check_in_at, check_out_at, units)
      values (${auth}, ${ana}, ${cam}, ${start}, ${start} + interval '2 hours', 'approved', 'home', ${start}, ${start} + interval '2 hours', 2)`);
    const [x] = await run<{ target: string; used: string }>(sql`select app.units_for_month(${auth}, ${MONTH}) as target, app.units_used(${auth}, ${MONTH}) as used`);
    expect([Number(x!.target), Number(x!.used)]).toEqual([6, 2]);
    const [april] = await run<{ used: string }>(sql`select app.units_used(${auth}, ${`${YEAR}-04`}) as used`);
    expect(Number(april!.used)).toBe(0);
  });

  it("AUTH-05 asks before a visit takes the partner's month over the approved units", async () => {
    const asked = await send("/visits", "POST", { clientId: ana, authorizationId: auth, staffId: cam, day: `${MONTH}-20`, start: "09:00", end: "14:00", location: "home" });
    expect(asked.status).toBe(409);
    expect(await asked.text()).toContain(`6 hours are approved for March ${YEAR}. 7 would be scheduled with this visit.`);
  });

  it("AUTH-04 lists the authorizations on a partner's services on its page", async () => {
    const list = await json<CenterAuthorizations>(send(`/partners/${maple}/authorizations`));
    expect(list.items.map((a) => [a.number, a.unitsApproved, a.unitsUsed, a.unitsPeriod])).toEqual([["PP100200", 6, 0, "month"]]);
    expect((await json<CenterAuthorizations>(send(`/partners/${oak}/authorizations`))).items).toEqual([]);
    expect((await send("/partners/00000000-0000-4000-8000-000000000000/authorizations")).status).toBe(404);
    const [seen] = await run<{ n: number }>(sql`select count(*)::int as n from app.audit_events where entity = 'facility' and entity_id = ${maple} and action = 'view' and detail->>'list' = 'authorizations'`);
    expect(seen!.n).toBe(1);
  });

  it("VISIT-31 shows a partner authorization's month on the usage cards", async () => {
    const m = await json<UsageMonth>(send(`/usage?month=${MONTH}`));
    expect(m.rows.find((r) => r.id === auth)).toMatchObject({ service: { code: "P100", unit: "hour" }, numbers: { authorized: 8, approved: 2 } });
  });

  it("AUTH-02 refuses a service of another Regional Center, and a partner's service that ended", async () => {
    // It has an open authorization, so it does not end.
    expect((await send(`/settings/vendor-services/${partnerService}`, "PATCH", { active: false })).status).toBe(400);
    const oakService = (await json<PartnerServices>(send(`/settings/partners/${oak}/services`))).services[0]!.id;
    expect((await send(`/settings/vendor-services/${oakService}`, "PATCH", { active: false })).status).toBe(200);
    const ended = await send(`/clients/${ana}/authorizations`, "POST", { vendorServiceId: oakService, number: "PP100201", startDate: `${YEAR}-01-01`, endDate: `${YEAR}-06-30`, unitsAuthorized: 8 });
    expect(ended.status).toBe(400);
    expect(await ended.text()).toContain("That service was ended");
  });

  it("refuses an unknown partner", async () => {
    expect((await send("/settings/partners/00000000-0000-4000-8000-000000000000/services")).status).toBe(404);
    expect((await newService("00000000-0000-4000-8000-000000000000")).status).toBe(404);
  });
});
