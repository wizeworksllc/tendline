// VISIT-38 D-180: a day of visits at one community partner, one individual after
// another, booked and changed at once. Each visit stays its own visit with its own
// service log. Synthetic people and places only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import type { ClientDetail, FacilityList, PartnerServices, RegionalCenterSummary, StaffDetail, VisitDetail, VisitGroupResult } from "@tendline/contracts";
import type { GeocodingAdapter } from "@tendline/adapter-geocoding";
import { createApp } from "../src/app.ts";

let t: TestDatabase;
let tenantId: string;
const host = "app.demo.localhost";
const AGENCY = "America/Los_Angeles";
const PLACE = { lat: 36.7377, lng: -119.7871 };
const geocoding: GeocodingAdapter = {
  async locate(a) {
    return a.line.includes("Fake Lane") ? PLACE : null;
  },
};
const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true, geocoding });
const call = (path: string, init: { method?: string; body?: object; staff?: string } = {}) =>
  app().request(`http://x/api/v1${path}`, {
    method: init.method ?? "GET",
    headers: { host, "content-type": "application/json", ...(init.staff ? { "x-tendline-dev-staff": init.staff } : {}) },
    ...(init.body ? { body: JSON.stringify(init.body) } : {}),
  });
const json = <T>(res: Response) => res.json() as Promise<T>;
const message = async (res: Response) => (await json<{ error: { message: string } }>(res)).error.message;
const inDays = (n: number) => {
  const d = new Date(`${new Date().toLocaleDateString("en-CA", { timeZone: AGENCY })}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const near = (m: number) => ({ lat: PLACE.lat + m / 111_195, lng: PLACE.lng, accuracyMeters: 10 });
const run = <T extends Record<string, unknown>>(q: ReturnType<typeof sql>) => withTenant(t.app.db, { tenantId }, (tx) => tx.execute<T>(q));

let program: string;
let consultant: string;
let other: string;
const people: { id: string; auth: string }[] = [];

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({
    ownerUrl: t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner"),
    tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)),
    withLocalDomains: true,
  });
  tenantId = (await resolveTenant(t.app.db, host))!.tenantId;
  // A coming holiday from tenants/ would ask first on some days of the year.
  await run(sql`delete from app.holidays where day > current_date`);
  const center = (await json<{ items: RegionalCenterSummary[] }>(await call("/settings/regional-centers"))).items[0]!;
  program = (
    await json<FacilityList>(await call("/settings/facilities", { method: "POST", body: { name: "Cedar Grove Day Program", type: "day_program", addressLine: "40 Fake Lane", city: "Fresno", zip: "93701" } }))
  ).items.find((f) => f.name === "Cedar Grove Day Program")!.id;
  const service = (
    await json<PartnerServices>(
      await call(`/settings/partners/${program}/services`, { method: "POST", body: { name: "Day program support", serviceCode: "P200", unit: "hour", kind: "consulting", rateCents: 5000, effectiveFrom: inDays(-400) } }),
    )
  ).services[0]!.id;
  for (const [first, n] of [["Ivy", 1], ["Jon", 2], ["Kim", 3], ["Lee", 4]] as const) {
    const id = (await json<ClientDetail>(await call("/clients", { method: "POST", body: { firstName: first, lastName: "Fixture", dob: "2001-02-03", regionalCenterId: center.id, services: ["consulting"] } }))).id;
    const auth = (
      await json<ClientDetail>(
        await call(`/clients/${id}/authorizations`, { method: "POST", body: { vendorServiceId: service, number: `PP2000${n}`, startDate: inDays(-10), endDate: inDays(60), unitsAuthorized: 200 } }),
      )
    ).authorizations[0]!.id;
    people.push({ id, auth });
  }
  const staff = async (name: string, email: string) => (await json<StaffDetail>(await call("/staff", { method: "POST", body: { name, email, roles: ["consultant"], title: "Consultant" } }))).id;
  consultant = await staff("Day Consultant", "day1@demo.example.test");
  other = await staff("Other Consultant", "day2@demo.example.test");
}, 120_000);
afterAll(() => t?.drop());

const row = (i: number, start: string, end: string, visitId?: string) => ({ ...(visitId ? { visitId } : {}), clientId: people[i]!.id, authorizationId: people[i]!.auth, start, end });
const book = (day: string, rows: object[], staff?: string, staffId = consultant) => call("/visits/groups", { method: "POST", ...(staff ? { staff } : {}), body: { staffId, facilityId: program, day, rows } });

describe("VISIT-38 a day of visits at one location", () => {
  it("VISIT-38 books one visit for each individual, back to back, all in one day at the partner", async () => {
    const day = inDays(5);
    const res = await book(day, [row(0, "08:00", "08:30"), row(1, "08:30", "09:15"), row(2, "09:30", "10:00")]);
    expect(res.status).toBe(201);
    const made = await json<VisitGroupResult>(res);
    expect(made.made).toBe(3);
    const first = await json<VisitDetail>(await call(`/visits/${made.firstVisitId}`));
    expect(first).toMatchObject({ status: "scheduled", facility: { id: program, name: "Cedar Grove Day Program" }, client: { id: people[0]!.id } });
    expect(first.group).toMatchObject({ id: made.groupId, facility: { id: program }, day });
    expect(first.group!.visits.map((v) => [v.client.firstName, v.start, v.end])).toEqual([["Ivy", "08:00", "08:30"], ["Jon", "08:30", "09:15"], ["Kim", "09:30", "10:00"]]);
    // Each visit is a visit of its own, with its own log, and names its day.
    const second = await json<VisitDetail>(await call(`/visits/${first.group!.visits[1]!.id}`));
    expect(second.group!.id).toBe(made.groupId);
    expect(second.serviceLogLocation).toMatchObject({ place: "facility", facility: { id: program } });
    const audited = await run<{ n: number }>(sql`select count(*)::int as n from app.audit_events where entity = 'visit' and action = 'create' and detail->>'group' = ${made.groupId}`);
    expect(audited[0]!.n).toBe(3);
  });

  it("VISIT-38 refuses a day whose visits overlap, name someone twice, or start in the past, and books nothing", async () => {
    const day = inDays(6);
    const overlap = await book(day, [row(0, "08:00", "09:00"), row(1, "08:30", "09:30")]);
    expect(overlap.status).toBe(400);
    expect(await message(overlap)).toMatch(/starts before visit 1 ends/);
    const twice = await book(day, [row(0, "08:00", "08:30"), row(0, "08:30", "09:00")]);
    expect(twice.status).toBe(400);
    expect((await book(inDays(-1), [row(0, "08:00", "08:30")])).status).toBe(400);
    const wrongAuth = await book(day, [{ clientId: people[0]!.id, authorizationId: people[1]!.auth, start: "08:00", end: "08:30" }]);
    expect(wrongAuth.status).toBe(400);
    expect(await message(wrongAuth)).toMatch(/Ivy Fixture/);
    const left = await run<{ n: number }>(sql`select count(*)::int as n from app.visits v join app.visit_groups g on g.id = v.group_id where v.scheduled_start::date = ${day}::date`);
    expect(left[0]!.n).toBe(0);
  });

  it("VISIT-38 SCHED-06 lets a consultant book a day of their own visits only", async () => {
    expect((await book(inDays(7), [row(0, "08:00", "08:30")], consultant, other)).status).toBe(400);
    expect((await book(inDays(7), [row(0, "08:00", "08:30")], consultant)).status).toBe(201);
  });

  it("VISIT-38 changes the whole day: new times and order, one taken out, one added; a started visit keeps its place", async () => {
    const day = inDays(9);
    const made = await json<VisitGroupResult>(await book(day, [row(0, "08:00", "08:30"), row(1, "08:30", "09:00"), row(2, "09:00", "09:30")]));
    const ids = (await json<VisitDetail>(await call(`/visits/${made.firstVisitId}`))).group!.visits.map((v) => v.id);
    const patch = (rows: object[]) => call(`/visits/groups/${made.groupId}`, { method: "PATCH", body: { staffId: consultant, facilityId: program, day, rows } });

    // Kim first, Ivy longer, Jon out, Lee in.
    const res = await patch([row(2, "08:00", "08:30", ids[2]), row(0, "08:30", "09:15", ids[0]), row(3, "09:15", "09:45")]);
    expect(res.status).toBe(200);
    const after = (await json<VisitDetail>(await call(`/visits/${ids[0]}`))).group!;
    expect(after.visits.map((v) => [v.client.firstName, v.start, v.end])).toEqual([["Kim", "08:00", "08:30"], ["Ivy", "08:30", "09:15"], ["Lee", "09:15", "09:45"]]);
    const out = await json<VisitDetail>(await call(`/visits/${ids[1]}`));
    expect(out).toMatchObject({ status: "cancelled", cancelReason: "Taken out of the day" });

    // A visit that started stays as it is.
    await run(sql`update app.visits set status = 'in_progress', check_in_at = now() where id = ${ids[2]}`);
    const moved = await patch([row(2, "08:15", "08:45", ids[2]), row(0, "08:45", "09:30", ids[0])]);
    expect(moved.status).toBe(400);
    expect(await message(moved)).toMatch(/Kim Fixture's visit has started/);
    const dropped = await patch([row(0, "08:30", "09:15", ids[0])]);
    expect(dropped.status).toBe(400);
    expect(await message(dropped)).toMatch(/stays in the day/);
    expect((await call(`/visits/groups/${made.groupId}`, { method: "PATCH", staff: other, body: { staffId: other, facilityId: program, day, rows: [row(2, "08:00", "08:30", ids[2])] } })).status).toBe(404);
  });

  it("VISIT-38 EXP-01 one check-in at the place covers the day: the next visit needs no reading, and has no drive", async () => {
    const made = await json<VisitGroupResult>(await book(inDays(11), [row(0, "08:00", "08:30"), row(1, "08:30", "09:00")]));
    const ids = (await json<VisitDetail>(await call(`/visits/${made.firstVisitId}`))).group!.visits.map((v) => v.id);
    await run(sql`update app.visits set scheduled_start = now() - interval '5 minutes', scheduled_end = now() + interval '25 minutes' where id = ${ids[0]!}`);
    const inFirst = await call(`/visits/${ids[0]}/check-in`, { method: "POST", staff: consultant, body: { method: "site", point: near(20), deviceTime: new Date().toISOString() } });
    expect(inFirst.status).toBe(200);
    await call(`/visits/${ids[0]}/check-out`, { method: "POST", staff: consultant, body: { point: near(20), deviceTime: new Date().toISOString() } });

    await run(sql`update app.visits set scheduled_start = now() - interval '2 minutes', scheduled_end = now() + interval '28 minutes' where id = ${ids[1]!}`);
    const next = await call(`/visits/${ids[1]}/check-in`, { method: "POST", staff: consultant, body: { method: "site", point: null, deviceTime: new Date().toISOString() } });
    expect(next.status).toBe(200);
    const checked = await json<VisitDetail>(next);
    expect(checked.flags.map((f) => f.code)).not.toContain("NO_LOCATION");
    expect(checked.verification).toBe("verified");
    const trip = await run<{ from_kind: string; claimed_miles: string }>(sql`select from_kind, claimed_miles from app.trips where visit_id = ${ids[1]!}`);
    expect(trip[0]).toMatchObject({ from_kind: "visit" });
    expect(Number(trip[0]!.claimed_miles)).toBe(0);

    // A visit not in a day still needs a reading.
    const alone = await json<VisitDetail>(
      await call("/visits", { method: "POST", body: { clientId: people[2]!.id, authorizationId: people[2]!.auth, staffId: other, day: inDays(12), start: "10:00", end: "10:30", location: "facility", facilityId: program } }),
    );
    await run(sql`update app.visits set scheduled_start = now() - interval '2 minutes', scheduled_end = now() + interval '28 minutes' where id = ${alone.id}`);
    const bare = await json<VisitDetail>(await call(`/visits/${alone.id}/check-in`, { method: "POST", staff: other, body: { method: "site", point: null, deviceTime: new Date().toISOString() } }));
    expect(bare.flags.map((f) => f.code)).toContain("NO_LOCATION");
  });
});
