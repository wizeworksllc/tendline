// VISIT-18 (D-91): who is assigned to a Regional Center or community partner,
// and which places a person sees in the consultant app. Synthetic people only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import type { ClientDetail, ClientTeam, CustomerDetail, FacilityList, MyCenter, MyPartner, MyPlaces, PlaceStaffList, RegionalCenterDetail, RegionalCenterSummary, StaffDetail } from "@tendline/contracts";
import { createApp } from "../src/app.ts";

let t: TestDatabase;
const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true });
const send = (path: string, method = "GET", body?: object, staff?: string, host = "app.demo.localhost") =>
  app().request(`http://x/api/v1${path}`, {
    method,
    headers: { host, "content-type": "application/json", ...(staff ? { "x-tendline-dev-staff": staff } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
const json = async <T>(res: Response | Promise<Response>) => (await (await res).json()) as T;

let tenantId: string;
let centerId: string;
let owner: string;
let ops: string;
let consultant: string;
let other: string;
let facility: string;
let emptyFacility: string;
let customer: string;
let mine: string;

const person = async (name: string, role: string) =>
  (await json<StaffDetail>(send("/staff", "POST", { name, email: `${name.toLowerCase().replace(/ /g, ".")}@demo.example.test`, roles: [role], title: role }))).id;
const client = async (firstName: string, lastName: string, facilityId?: string) => {
  const id = (await json<ClientDetail>(send("/clients", "POST", { firstName, lastName, dob: "2012-03-03", regionalCenterId: centerId, services: ["consulting"] }))).id;
  if (facilityId) await withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`update app.clients set facility_id = ${facilityId} where id = ${id}`));
  return id;
};
const addFacility = async (name: string) =>
  (await json<FacilityList>(send("/settings/facilities", "POST", { name, type: "group_home", addressLine: "1 Fake Lane", city: "Fresno", zip: "93701" }))).items.find((f) => f.name === name)!.id;
const places = (staff: string) => json<MyPlaces>(send("/me/places", "GET", undefined, staff));
const assign = (kind: string, placeId: string, staffId: string, by = ops) => send("/place-assignments", "POST", { kind, placeId, staffId }, by);

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({
    ownerUrl: t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner"),
    tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)),
    withLocalDomains: true,
  });
  tenantId = (await resolveTenant(t.app.db, "app.demo.localhost"))!.tenantId;
  centerId = (await json<{ items: RegionalCenterSummary[] }>(send("/settings/regional-centers"))).items[0]!.id;
  owner = await person("Olive Owner", "owner");
  ops = await person("Otto Ops", "operations");
  consultant = await person("Cam Consultant", "consultant");
  other = await person("Noa Consultant", "consultant");
  facility = await addFacility("Maple Home");
  emptyFacility = await addFacility("Pine Home");
  customer = (await json<CustomerDetail>(send("/private-pay/customers", "POST", { name: "Fixture County Office" }))).id;
  mine = await client("Ana", "Mine", facility);
  await client("Bea", "Other", facility);
}, 120_000);

afterAll(async () => {
  await t?.drop();
});

describe("VISIT-18 places a person works with (D-91)", () => {
  it("VISIT-18 gives a person no place until the office or an individual gives one", async () => {
    expect(await places(consultant)).toEqual({ centers: [], partners: [] });
    expect((await send(`/me/places/partners/${facility}`, "GET", undefined, consultant)).status).toBe(404);
    expect((await send(`/me/places/centers/${centerId}`, "GET", undefined, consultant)).status).toBe(404);
  });

  it("VISIT-18 shows the places of an individual the person is on now, others there by initials, and never assigns the person to the place", async () => {
    const team = await json<ClientTeam>(send(`/clients/${mine}/team`, "POST", { staffId: consultant, role: "consultant" }, owner));
    const list = await places(consultant);
    expect(list.partners).toMatchObject([{ id: facility, type: "group_home", assigned: false, mine: 1 }]);
    expect(list.centers).toMatchObject([{ id: centerId, assigned: false, mine: 1 }]);

    const res = await send(`/me/places/partners/${facility}`, "GET", undefined, consultant);
    const text = await res.clone().text();
    const page = await json<MyPartner>(res);
    expect(page.clients.mine).toMatchObject([{ id: mine, firstName: "Ana", lastName: "Mine" }]);
    expect(page.clients).toMatchObject({ others: ["B.O."], othersTotal: 1 });
    expect(text).not.toContain("Bea");
    const center = await json<MyCenter>(send(`/me/places/centers/${centerId}`, "GET", undefined, consultant));
    expect(center.clients.mine).toHaveLength(1);
    expect((await json<PlaceStaffList>(send(`/place-assignments?kind=facility&place=${facility}`, "GET", undefined, ops))).items).toEqual([]);

    // The assignment to the individual ends, and the places go with it.
    const member = team.members.find((m) => m.staff.id === consultant)!;
    expect((await send(`/clients/${mine}/team/${member.id}/end`, "POST", undefined, owner)).status).toBe(200);
    expect(await places(consultant)).toEqual({ centers: [], partners: [] });
    expect((await send(`/me/places/partners/${facility}`, "GET", undefined, consultant)).status).toBe(404);
  });

  it("VISIT-18 does not count a past visit as being assigned to an individual", async () => {
    const center = await json<RegionalCenterDetail>(send(`/settings/regional-centers/${centerId}`));
    const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
    const auth = (
      await json<ClientDetail>(
        send(`/clients/${mine}/authorizations`, "POST", { vendorServiceId: center.services[0]!.id, number: "55500181", startDate: day(-10), endDate: day(30), unitsAuthorized: 80 }),
      )
    ).authorizations[0]!.id;
    await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute(sql`insert into app.visits (authorization_id, client_id, staff_id, scheduled_start, scheduled_end, status, location_type)
        values (${auth}, ${mine}, ${other}, now() - interval '2 days', now() - interval '2 days' + interval '1 hour', 'submitted', 'home')`),
    );
    expect((await places(other)).partners).toEqual([]);
  });

  it("VISIT-18 shows the person's own next visit with each of their individuals, and nobody else's", async () => {
    const team = await json<ClientTeam>(send(`/clients/${mine}/team`, "POST", { staffId: other, role: "consultant" }, owner));
    const next = async () => (await json<MyPartner>(send(`/me/places/partners/${facility}`, "GET", undefined, other))).clients.mine[0]!.nextVisit;
    expect(await next()).toBeNull();
    const add = (staff: string, days: number) =>
      withTenant(t.app.db, { tenantId }, (tx) =>
        tx.execute(sql`insert into app.visits (authorization_id, client_id, staff_id, scheduled_start, scheduled_end, status, location_type)
          select a.id, a.client_id, ${staff}, now() + make_interval(days => ${days}::int), now() + make_interval(days => ${days}::int) + interval '1 hour', 'scheduled', 'home'
          from app.authorizations a where a.client_id = ${mine} limit 1`),
      );
    await add(consultant, 1);
    expect(await next()).toBeNull();
    await add(other, 3);
    expect(await next()).toMatchObject({ day: expect.any(String), time: expect.any(String) });
    await send(`/clients/${mine}/team/${team.members.find((m) => m.staff.id === other)!.id}/end`, "POST", undefined, owner);
  });

  it("VISIT-18 lets Owner and Operations assign a person, once, and end it", async () => {
    const made = await assign("facility", emptyFacility, consultant);
    expect(made.status).toBe(201);
    const list = await json<PlaceStaffList>(made);
    expect(list.items).toMatchObject([{ staff: { id: consultant } }]);
    expect(list.choices.some((p) => p.id === consultant)).toBe(false);
    expect((await assign("facility", emptyFacility, consultant)).status).toBe(400);
    expect((await assign("center", centerId, consultant, owner)).status).toBe(201);
    expect((await assign("customer", customer, consultant, owner)).status).toBe(201);

    const seen = await places(consultant);
    expect(seen.centers).toMatchObject([{ id: centerId, assigned: true, mine: 0 }]);
    expect(seen.partners).toMatchObject([
      { id: customer, type: null, privatePay: true, assigned: true },
      { id: emptyFacility, assigned: true, mine: 0 },
    ]);
    expect((await json<MyPartner>(send(`/me/places/partners/${customer}`, "GET", undefined, consultant))).name).toBe("Fixture County Office");
    expect((await json<MyCenter>(send(`/me/places/centers/${centerId}`, "GET", undefined, consultant))).clients).toMatchObject({ mine: [], othersTotal: 2 });

    expect((await send(`/place-assignments/${list.items[0]!.id}/end`, "POST", undefined, ops)).status).toBe(200);
    expect((await send(`/place-assignments/${list.items[0]!.id}/end`, "POST", undefined, ops)).status).toBe(404);
    expect((await places(consultant)).partners.map((p) => p.id)).toEqual([customer]);
    // An ended one can be given again.
    expect((await assign("facility", emptyFacility, consultant)).status).toBe(201);
  });

  it("PLAT-12 VISIT-17 D-131 gives a partner's row its facility's photo, and none to a customer billed directly", async () => {
    const photo = randomUUID();
    await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute(
        sql`insert into app.profile_photos (id, tenant_id, facility_id, blob_key, content_type, size_bytes, sha256) values (${photo}, ${tenantId}, ${emptyFacility}, ${`tenants/${tenantId}/photos/${photo}`}, 'image/webp', 10, ${"0".repeat(64)})`,
      ),
    );
    const { partners } = await places(consultant);
    expect(partners.find((p) => p.id === emptyFacility)?.photoId).toBe(photo);
    expect(partners.find((p) => p.id === customer)?.photoId).toBeNull();
  });

  it("VISIT-18 keeps everyone else from assigning people or reading who is assigned", async () => {
    const bcba = await person("Dee Bcba", "bcba");
    for (const who of [consultant, bcba]) {
      expect((await assign("facility", facility, who, who)).status).toBe(403);
      expect((await send(`/place-assignments?kind=facility&place=${facility}`, "GET", undefined, who)).status).toBe(403);
    }
  });

  it("TEN-01 VISIT-18 refuses a place or a person of another agency", async () => {
    const tk = (await json<{ items: RegionalCenterSummary[] }>(send("/settings/regional-centers", "GET", undefined, undefined, "app.tk.localhost"))).items[0]!.id;
    expect((await assign("center", tk, consultant)).status).toBe(404);
  });

  it("PLAT-03 VISIT-18 records who was assigned and who opened a place", async () => {
    const rows = await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute<{ entity: string; action: string }>(sql`select entity, action from app.audit_events where entity = 'place_assignment' or detail->>'screen' in ('field_partner', 'field_center')`),
    );
    expect(rows.filter((x) => x.entity === "place_assignment" && x.action === "create").length).toBeGreaterThanOrEqual(4);
    expect(rows.some((x) => x.entity === "facility" && x.action === "view")).toBe(true);
  });
});
