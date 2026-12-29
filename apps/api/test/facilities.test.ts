// VISIT-10: a visit at a facility checks in with no client card, by the
// phone's location against the facility's address. Addresses become map
// points through the geocoder when they are saved. Synthetic places only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import type { AuditLog, ApprovalList, ClientDetail, CustomerDetail, CustomerList, FacilityAdded, FacilityList, FacilitySession, FacilitySessionList, MyDay, HoursReport, Me, MyBoard, MySession, PartnerDetail, PartnerPlaces, PayPeriodDetail, PrivateInvoiceDetail, PrivatePayOverview, RegionalCenterDetail, RegionalCenterSummary, StaffDetail, VisitDetail, VisitOptions } from "@tendline/contracts";
import type { GeocodingAdapter } from "@tendline/adapter-geocoding";
import { memoryStorage } from "@tendline/adapter-storage";
import { createApp } from "../src/app.ts";

let t: TestDatabase;
let tenantId: string;
const host = "app.demo.localhost";
const AGENCY = "America/Los_Angeles";
/** Every street on Fake Lane is found; anything else is not. */
const PLACE = { lat: 36.7377, lng: -119.7871 };
const geocoding: GeocodingAdapter = {
  async locate(a) {
    return a.line.includes("Fake Lane") ? PLACE : null;
  },
};
const storage = memoryStorage();
const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true, geocoding, storage });
/** A multipart request, as the consultant app sends an expense with its receipt. */
const upload = (path: string, fields: Record<string, string | Blob>, staff: string, method = "POST") => {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) form.append(k, v);
  return app().request(`http://x/api/v1${path}`, { method, headers: { host, "x-tendline-dev-staff": staff }, body: form });
};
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
/** A point m meters north of the facility. */
const near = (m: number) => ({ lat: PLACE.lat + m / 111_195, lng: PLACE.lng, accuracyMeters: 10 });

let clientId: string;
let authorizationId: string;
let consultant: string;
let facilityId: string;

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({
    ownerUrl: t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner"),
    tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)),
    withLocalDomains: true,
  });
  // PLAT-07: these tests book visits days ahead, and a coming holiday from tenants/ would ask first on some days of the year.
  for (const { id } of await t.owner.db.execute<{ id: string }>(sql`select id from platform.tenants`)) {
    await withTenant(t.app.db, { tenantId: id }, (tx) => tx.execute(sql`delete from app.holidays where day > current_date`));
  }
  tenantId = (await resolveTenant(t.app.db, host))!.tenantId;
  const center = (await json<{ items: RegionalCenterSummary[] }>(await call("/settings/regional-centers"))).items[0]!;
  const svc = (await json<RegionalCenterDetail>(await call(`/settings/regional-centers/${center.id}`))).services[0]!;
  const client = await json<ClientDetail>(
    await call("/clients", { method: "POST", body: { firstName: "Fay", lastName: "Fixture", dob: "2012-03-04", regionalCenterId: center.id, services: ["consulting"] } }),
  );
  clientId = client.id;
  authorizationId = (
    await json<ClientDetail>(
      await call(`/clients/${clientId}/authorizations`, {
        method: "POST",
        body: { vendorServiceId: svc.id, number: "55500091", startDate: inDays(-10), endDate: inDays(30), unitsAuthorized: 80 },
      }),
    )
  ).authorizations[0]!.id;
  consultant = (
    await json<StaffDetail>(await call("/staff", { method: "POST", body: { name: "Site Consultant", email: "site1@demo.example.test", roles: ["consultant"], title: "Consultant" } }))
  ).id;
});
afterAll(async () => {
  await t?.drop();
});

describe("facilities (VISIT-10)", () => {
  it("VISIT-10 adds a facility and finds its address on the map", async () => {
    const res = await call("/settings/facilities", {
      method: "POST",
      body: { name: "Oak Street Home", type: "group_home", addressLine: "10 Fake Lane", city: "Fresno", zip: "93721" },
    });
    expect(res.status).toBe(201);
    const made = (await json<FacilityList>(res)).items.find((f) => f.name === "Oak Street Home")!;
    expect(made).toMatchObject({ type: "group_home", mapped: true, clients: 0, active: true });
    facilityId = made.id;
    const again = await call("/settings/facilities", { method: "POST", body: { name: "oak street home", type: "day_program", addressLine: "1 Main St", city: "Fresno", zip: "93721" } });
    expect(again.status).toBe(400);
    const lost = await json<FacilityList>(await call(`/settings/facilities/${facilityId}`, { method: "PATCH", body: { addressLine: "99 Nowhere Rd" } }));
    expect(lost.items.find((f) => f.id === facilityId)!.mapped).toBe(false);
    const found = await json<FacilityList>(await call(`/settings/facilities/${facilityId}`, { method: "PATCH", body: { addressLine: "10 Fake Lane" } }));
    expect(found.items.find((f) => f.id === facilityId)!.mapped).toBe(true);
  });

  it("VISIT-03 VISIT-10 geocodes a client's home address when it changes, and names their facility", async () => {
    const before = await json<ClientDetail>(await call(`/clients/${clientId}`));
    expect(before.mapped).toBe(false);
    const after = await json<ClientDetail>(
      await call(`/clients/${clientId}`, { method: "PATCH", body: { addressLine: "12 Fake Lane", city: "Fresno", zip: "93721", facilityId } }),
    );
    expect(after.mapped).toBe(true);
    expect(after.facility).toEqual({ id: facilityId, name: "Oak Street Home" });
    const options = await json<VisitOptions>(await call("/visits/options"));
    // The booking shows the address check-in is measured from.
    expect(options.facilities).toContainEqual({ id: facilityId, name: "Oak Street Home", addressLine: "10 Fake Lane", city: "Fresno", phone: null, hours: [] });
    expect(options.clients.find((c) => c.id === clientId)!.facilityId).toBe(facilityId);
  });

  it("VISIT-10 books a visit at a facility only with the facility named", async () => {
    const book = (body: object) =>
      call("/visits", { method: "POST", body: { clientId, authorizationId, staffId: consultant, day: inDays(3), start: "09:00", end: "10:00", location: "facility", ...body } });
    const missing = await book({});
    expect(missing.status).toBe(400);
    expect(await message(missing)).toBe("Choose the facility the visit is at");
    const booked = await json<VisitDetail>(await book({ facilityId }));
    expect(booked.facility).toEqual({ id: facilityId, name: "Oak Street Home", mapped: true });
    const home = await json<VisitDetail>(await call(`/visits/${booked.id}`, { method: "PATCH", body: { location: "home" } }));
    expect(home.facility).toBeNull();
    await call(`/visits/${booked.id}`, { method: "PATCH", body: { status: "cancelled", cancelReason: "Test clean-up" } });
  });

  it("VISIT-10 checks in at the facility with no card, verified by its address, and flags a phone far from it", async () => {
    const startNow = async (location: "facility" | "home", start: string) => {
      const v = await json<VisitDetail>(
        await call("/visits", {
          method: "POST",
          body: { clientId, authorizationId, staffId: consultant, day: inDays(4), start, end: `${start.slice(0, 2)}:45`, location, ...(location === "facility" ? { facilityId } : {}) },
        }),
      );
      await withTenant(t.app.db, { tenantId }, (tx) =>
        tx.execute(sql`update app.visits set scheduled_start = now() - interval '5 minutes', scheduled_end = now() + interval '40 minutes' where id = ${v.id}`),
      );
      return v.id;
    };
    const checkIn = (id: string, point: object) =>
      call(`/visits/${id}/check-in`, { method: "POST", staff: consultant, body: { method: "site", point, deviceTime: new Date().toISOString() } });

    const there = await checkIn(await startNow("facility", "06:00"), near(40));
    expect(there.status).toBe(200);
    const done = await json<VisitDetail>(there);
    expect(done).toMatchObject({ checkInMethod: "site", verification: "verified", flags: [], checkInCard: null });

    const away = await json<VisitDetail>(await checkIn(await startNow("facility", "07:00"), near(2000)));
    expect(away.flags.map((f) => f.code)).toEqual(["OUTSIDE_RADIUS"]);
    expect(away.flags.map((f) => f.code)).not.toContain("MANUAL_CHECKIN");

    const notThere = await checkIn(await startNow("home", "08:00"), near(10));
    expect(notThere.status).toBe(400);
    expect(await message(notThere)).toMatch(/not at a facility/);
  });
});

describe("facility sessions (VISIT-10)", () => {
  let sessionId: string;
  const book = (body: object) =>
    call("/facility-sessions", { method: "POST", body: { facilityId, staffId: consultant, service: "training", topic: "De-escalation basics", day: inDays(6), start: "13:00", end: "15:00", ...body } });

  it("VISIT-10 books a session with no client, and never double-books a person", async () => {
    const made = await book({});
    expect(made.status).toBe(201);
    const session = await json<FacilitySession>(made);
    expect(session).toMatchObject({ status: "scheduled", service: "training", facility: { id: facilityId, name: "Oak Street Home" }, invoice: null });
    sessionId = session.id;

    const overlap = await book({ start: "14:00", end: "16:00" });
    expect(overlap.status).toBe(400);
    expect(await message(overlap)).toBe("Site Consultant already has a session at Oak Street Home from 13:00 to 15:00 that day");
    const visit = await call("/visits", { method: "POST", body: { clientId, authorizationId, staffId: consultant, day: inDays(6), start: "14:30", end: "15:30", location: "home" } });
    expect(visit.status).toBe(400);
    expect(await message(visit)).toMatch(/already has a session at Oak Street Home/);

    const list = await json<FacilitySessionList>(await call(`/facility-sessions?facility=${facilityId}`));
    expect(list.items.map((x) => x.id)).toContain(sessionId);
  });

  it("VISIT-10 checks in and out of a session by the facility's address, and shows it on the person's day", async () => {
    await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute(sql`update app.facility_sessions set scheduled_start = now() - interval '5 minutes', scheduled_end = now() + interval '1 hour' where id = ${sessionId}`),
    );
    const other = (
      await json<StaffDetail>(await call("/staff", { method: "POST", body: { name: "Other Consultant", email: "site2@demo.example.test", roles: ["consultant"], title: "Consultant" } }))
    ).id;
    const someoneElse = await call(`/facility-sessions/${sessionId}/check-in`, { method: "POST", staff: other, body: { point: near(10), deviceTime: new Date().toISOString() } });
    expect(someoneElse.status).toBe(400);
    expect(await message(someoneElse)).toBe("Only the person booked for this session can check in or out of it");

    const mine = await json<MySession>(await call(`/me/facility-sessions/${sessionId}`, { staff: consultant }));
    expect(mine).toMatchObject({ addressOnMap: true, minutesSoFar: null, place: { addressLine: "10 Fake Lane", city: "Fresno", zip: "93721", phone: null } });
    // PLAT-10: the facility as a map point, for the small map on the session screen.
    expect(mine.point!.lat).toBeCloseTo(PLACE.lat, 5);
    expect(mine.point!.lng).toBeCloseTo(PLACE.lng, 5);
    // VISIT-22: the phone says "You are at the right place" from the same point.
    expect(mine.placeCheck).toEqual({ address: { ...mine.point!, radiusMeters: null }, places: [], radiusMeters: 150 });
    const day = await json<MyDay>(await call("/me/day", { staff: consultant }));
    expect(day.sessions.map((x) => x.id)).toContain(sessionId);

    const inn = await json<FacilitySession>(await call(`/facility-sessions/${sessionId}/check-in`, { method: "POST", staff: consultant, body: { point: near(30), deviceTime: new Date().toISOString() } }));
    expect(inn).toMatchObject({ status: "in_progress", verification: "verified", flags: [] });
    const out = await json<FacilitySession>(await call(`/facility-sessions/${sessionId}/check-out`, { method: "POST", staff: consultant, body: { point: near(30), deviceTime: new Date().toISOString() } }));
    expect(out.status).toBe("done");
    expect(out.flags.map((f) => f.code)).toEqual(["DURATION_UNUSUAL"]);

    const moved = await call(`/facility-sessions/${sessionId}`, { method: "PATCH", body: { start: "10:00" } });
    expect(moved.status).toBe(400);
  });

  it("BILL-07 VISIT-10 bills a done session to the facility's customer by its hours, once", async () => {
    const customer = await json<{ id: string }>(await call("/private-pay/customers", { method: "POST", body: { name: "Oak Street Home LLC (fictional)" } }));
    await call(`/settings/facilities/${facilityId}`, { method: "PATCH", body: { customerId: customer.id } });
    const waiting = async () => (await json<PrivatePayOverview>(await call("/private-pay"))).unbilled.find((u) => u.customer.id === customer.id);
    // D-109: with no rate on its day it can't be billed yet, and the list says so.
    expect(await waiting()).toMatchObject({ sessionIds: [sessionId], amountCents: 0, unrated: 1, draftId: null });
    await call(`/private-pay/customers/${customer.id}/rates`, { method: "POST", body: { service: "training", unit: "hour", rateCents: 12000, effectiveFrom: "2026-01-01" } });
    const ready = (await waiting())!;
    expect(ready).toMatchObject({ unrated: 0, services: [{ service: "training", sessions: 1 }] });

    // Start invoice makes the draft with its sessions in one step, for exactly the amount the list showed.
    const started = await json<PrivateInvoiceDetail>(await call("/private-pay/invoices", { method: "POST", body: { customerId: customer.id, sessionIds: ready.sessionIds } }));
    expect(started.lines).toHaveLength(1);
    expect(started.amountCents).toBe(ready.amountCents);
    expect(await waiting()).toBeUndefined();
    await call(`/private-pay/invoices/${started.id}`, { method: "DELETE" });

    const draft = await json<PrivateInvoiceDetail>(await call("/private-pay/invoices", { method: "POST", body: { customerId: customer.id } }));
    expect(draft.sessions.map((x) => x.id)).toEqual([sessionId]);
    expect((await waiting())!.draftId).toBe(draft.id);
    const billed = await call(`/private-pay/invoices/${draft.id}/sessions`, { method: "POST", body: { ids: [sessionId] } });
    expect(billed.status).toBe(201);
    const after = await json<PrivateInvoiceDetail>(billed);
    expect(after.sessions).toEqual([]);
    expect(after.lines).toHaveLength(1);
    expect(after.lines[0]).toMatchObject({ service: "training", unit: "hour", description: "Training at Oak Street Home: De-escalation basics", rateCents: 12000 });
    expect(after.lines[0]!.quantity).toBeGreaterThan(0);

    const twice = await call(`/private-pay/invoices/${draft.id}/sessions`, { method: "POST", body: { ids: [sessionId] } });
    expect(twice.status).toBe(400);

    await call(`/private-pay/invoices/${draft.id}/lines/${after.lines[0]!.id}`, { method: "DELETE" });
    const freed = await json<PrivateInvoiceDetail>(await call(`/private-pay/invoices/${draft.id}`));
    expect(freed.sessions.map((x) => x.id)).toEqual([sessionId]);
  });

  it("BILL-07 VISIT-10 adds a customer from a place Tendline knows, with its first rates, in one step (D-110)", async () => {
    const list = async () => json<CustomerList>(await call("/private-pay/customers"));
    await call("/settings/facilities", { method: "POST", body: { name: "Birch Court Home", type: "group_home", addressLine: "12 Fixture Ct", city: "Clovis", zip: "93611", phone: "(559) 555-0148" } });
    const place = (await list()).places.find((p) => p.name === "Birch Court Home")!;
    const add = (body: object) => call("/private-pay/customers", { method: "POST", body });
    const rates = [{ service: "consulting", unit: "hour", rateCents: 9500 }, { service: "training", unit: "session", rateCents: 35000 }];
    expect(await message(await add({ facilityId: place.id, rates: [rates[0]!, rates[0]!] }))).toBe("Each service has one first rate");
    const made = await add({ facilityId: place.id, contactName: "Dana Whitlock", email: "billing@birch.example.test", termsDays: 15, rates });
    expect(made.status).toBe(201);
    const { id } = await json<{ id: string }>(made);

    const one = await json<CustomerDetail>(await call(`/private-pay/customers/${id}`));
    expect(one).toMatchObject({ name: "Birch Court Home", contactName: "Dana Whitlock", phone: "(559) 555-0148", addressLine: "12 Fixture Ct", city: "Clovis", state: "CA", zip: "93611", termsDays: 15 });
    expect(one.places).toEqual([{ id: place.id, name: "Birch Court Home", type: "group_home", clients: 0 }]);
    // With no finished work waiting, the rates start today.
    expect(one.rates.map((r) => [r.service, r.unit, r.rateCents, r.effectiveFrom])).toEqual(rates.map((r) => [r.service, r.unit, r.rateCents, one.today]).sort());
    expect(one).toMatchObject({ hasRates: true, unbilled: null, dueOn: null, daysLate: 0, usualDaysToPay: null });

    // The place has its payer now: it is off the list, and a second customer can't take it. Nothing is half saved.
    const after = await list();
    expect(after.places.map((p) => p.id)).not.toContain(place.id);
    expect((await add({ facilityId: place.id, name: "Someone Else LLC", rates })).status).toBe(400);
    expect((await list()).customers).toHaveLength(after.customers.length);
    // A session at the first customer's place, still on no invoice, shows on its row.
    expect(after.customers.find((c) => c.name === "Oak Street Home LLC (fictional)")!.unbilled).toMatchObject({ sessionIds: [sessionId], unrated: 0 });
  });

  it("PAY-01 PAY-02 VISIT-10 pays a done session by its hours under its own pay code, and locks it once exported", async () => {
    // The session took place yesterday, so a period ending yesterday can be exported.
    await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute(sql`update app.facility_sessions set scheduled_start = scheduled_start - interval '1 day', scheduled_end = scheduled_end - interval '1 day',
        check_in_at = check_in_at - interval '1 day', check_out_at = check_out_at - interval '1 day' where id = ${sessionId}`),
    );
    const yesterday = inDays(-1);
    const made = await call("/payroll", { method: "POST", body: { startsOn: yesterday, endsOn: yesterday } });
    expect(made.status).toBe(201);
    const period = await json<PayPeriodDetail>(made);
    const line = period.lines.find((l) => l.payCode === "FACILITY-TRAINING");
    expect(line).toMatchObject({ day: yesterday, visits: 1, mileageCents: 0, expensesCents: 0, late: false });
    // Q-29: the drive from the visit before it is on the line. The agency has no mileage rate here: the miles are unrated, never paid at $0 (EXP-01).
    expect(line!.miles).toBeGreaterThan(0);
    expect(line!.unratedMiles).toBe(line!.miles);
    expect(period).toMatchObject({ sessions: 1, openSessions: 0 });

    // DASH-01: its hours count on the person's hours, listed apart from visits.
    const report = await json<HoursReport>(await call(`/reports/hours?month=${yesterday.slice(0, 7)}&staff=${consultant}`));
    expect(report.totals.sessions).toBe(1);
    expect(report.sessions).toMatchObject([{ id: sessionId, facility: { id: facilityId, name: "Oak Street Home" }, service: "training" }]);

    // EXP-01: no export while miles have no rate. A rate set now, from that day, pays them.
    const refused = await call(`/payroll/${period.id}/export`, { method: "POST" });
    expect(refused.status).toBe(400);
    expect((await json<{ error: { message: string } }>(refused)).error.message).toContain("no mileage rate");
    expect((await call("/settings/mileage/rates", { method: "POST", body: { rateMills: 700, effectiveFrom: yesterday } })).status).toBe(201);
    const rated = (await json<PayPeriodDetail>(await call(`/payroll/${period.id}`))).lines.find((l) => l.payCode === "FACILITY-TRAINING")!;
    expect(rated).toMatchObject({ unratedMiles: 0, mileageCents: Math.round((rated.miles * 700) / 10) });

    const exported = await call(`/payroll/${period.id}/export`, { method: "POST" });
    expect(exported.status).toBe(200);
    const csv = await (await call(`/payroll/${period.id}/file`)).text();
    expect(csv).toContain("FACILITY-TRAINING");

    // Paid once: the session is stamped, and its times can't change.
    const next = await json<PayPeriodDetail>(await call("/payroll", { method: "POST", body: { startsOn: inDays(0), endsOn: inDays(0) } }));
    expect(next.sessions).toBe(0);
    await expect(
      withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`update app.facility_sessions set check_out_at = check_out_at + interval '1 hour' where id = ${sessionId}`)),
    ).rejects.toThrow();
  });

  it("BILL-07 VISIT-10 prices finished work from before the customer was added (D-110)", async () => {
    // The session above took place yesterday. Its place gets a new payer, whose rates start on that day.
    await call(`/settings/facilities/${facilityId}`, { method: "PATCH", body: { customerId: null } });
    const { id } = await json<{ id: string }>(await call("/private-pay/customers", { method: "POST", body: { facilityId, rates: [{ service: "training", unit: "session", rateCents: 35000 }] } }));
    const one = async () => json<CustomerDetail>(await call(`/private-pay/customers/${id}`));
    expect(await one()).toMatchObject({ rates: [{ effectiveFrom: inDays(-1) }], unbilled: { sessionIds: [sessionId], amountCents: 35000, unrated: 0 } });

    // Older days had no rate, so one may start before the first; a day already priced keeps its rate.
    const rate = (effectiveFrom: string, rateCents: number) => call(`/private-pay/customers/${id}/rates`, { method: "POST", body: { service: "training", unit: "session", rateCents, effectiveFrom } });
    expect((await rate(inDays(0), 40000)).status).toBe(400);
    expect((await rate(inDays(-1), 40000)).status).toBe(400);
    expect((await rate(inDays(-30), 30000)).status).toBe(201);
    expect(await one()).toMatchObject({ rates: [{ rateCents: 35000 }], unbilled: { amountCents: 35000 } });
  });
});

describe("visit expenses (EXP-03)", () => {
  it("EXP-03 adds an expense with a receipt photo on the consultant's own visit, opens the receipt, and removes it", async () => {
    const v = await json<VisitDetail>(
      await call("/visits", { method: "POST", body: { clientId, authorizationId, staffId: consultant, day: inDays(5), start: "06:00", end: "06:45", location: "facility", facilityId } }),
    );
    await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute(sql`update app.visits set scheduled_start = now() - interval '5 minutes', scheduled_end = now() + interval '40 minutes' where id = ${v.id}`),
    );
    const early = await upload(`/visits/${v.id}/expenses`, { category: "parking", amount: "4.00" }, consultant);
    // D-170: an expense can be on the visit before it starts.
    expect(early.ok).toBe(true);
    const [first] = (await json<VisitDetail>(await call(`/visits/${v.id}`))).expenses;
    expect((await call(`/visits/${v.id}/expenses/${first!.id}`, { method: "DELETE", staff: consultant })).ok).toBe(true);
    await call(`/visits/${v.id}/check-in`, { method: "POST", staff: consultant, body: { method: "site", point: near(10), deviceTime: new Date().toISOString() } });

    const jpeg = new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4])], { type: "image/jpeg" });
    const added = await upload(`/visits/${v.id}/expenses`, { category: "parking", amount: "$12.50", note: "Garage on 5th", receipt: jpeg }, consultant);
    expect(added.status).toBe(201);
    const withOne = await json<VisitDetail>(added);
    expect(withOne.expenses).toEqual([{ id: expect.any(String), category: "parking", amountCents: 1250, note: "Garage on 5th", receipt: { type: "image/jpeg", bytes: 8 } }]);

    expect(await message(await upload(`/visits/${v.id}/expenses`, { category: "other", amount: "3" }, consultant))).toBe("Say what an Other expense was for");
    expect(await message(await upload(`/visits/${v.id}/expenses`, { category: "tolls", amount: "abc" }, consultant))).toMatch(/dollars and cents/);
    const notAPhoto = await upload(`/visits/${v.id}/expenses`, { category: "tolls", amount: "2", receipt: new Blob(["hello"], { type: "image/jpeg" }) }, consultant);
    expect(await message(notAPhoto)).toMatch(/not a photo or a PDF/);

    const receipt = await call(`/expenses/${withOne.expenses[0]!.id}/receipt`);
    expect(receipt.status).toBe(200);
    expect(receipt.headers.get("content-type")).toBe("image/jpeg");
    expect(receipt.headers.get("cache-control")).toBe("private, no-store");

    // D-164: the same expense changed, its receipt kept, then replaced, then taken off.
    const one = withOne.expenses[0]!.id;
    const change = (fields: Record<string, string | Blob>, staff = consultant) => upload(`/visits/${v.id}/expenses/${one}`, fields, staff, "PUT");
    expect((await json<VisitDetail>(await change({ category: "tolls", amount: "8" }))).expenses).toEqual([{ id: one, category: "tolls", amountCents: 800, note: null, receipt: { type: "image/jpeg", bytes: 8 } }]);
    const pdf = new Blob([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 1])], { type: "application/pdf" });
    expect((await json<VisitDetail>(await change({ category: "tolls", amount: "8", receipt: pdf }))).expenses[0]!.receipt).toEqual({ type: "application/pdf", bytes: 6 });
    expect((await json<VisitDetail>(await change({ category: "tolls", amount: "8", receiptGone: "1" }))).expenses[0]!.receipt).toBeNull();
    expect((await call(`/expenses/${one}/receipt`)).status).toBe(404);
    expect((await upload(`/visits/${v.id}/expenses/${crypto.randomUUID()}`, { category: "tolls", amount: "8" }, consultant, "PUT")).status).toBe(404);

    const removed = await json<VisitDetail>(await call(`/visits/${v.id}/expenses/${one}`, { method: "DELETE", staff: consultant }));
    expect(removed.expenses).toEqual([]);

    // PLAT-03 (D-165): each of those is in the audit log, with what it cost before and after, and none of the words.
    const log = await json<AuditLog>(await call(`/settings/audit?client=${clientId}&size=100`));
    const mine = log.items.filter((e) => e.entityId === v.id && (e.detail.expense || e.detail.part === "receipt")).map((e) => e.detail).toReversed();
    expect(mine).toEqual([
      { expense: { did: "added", category: "parking", cents: 400, wasCents: null } },
      { expense: { did: "removed", category: "parking", cents: 400, wasCents: null } },
      { expense: { did: "added", category: "parking", cents: 1250, wasCents: null }, part: "receipt" },
      { part: "receipt" },
      { expense: { did: "changed", category: "tolls", cents: 800, wasCents: 1250 }, part: "receipt" },
      { expense: { did: "changed", category: "tolls", cents: 800, wasCents: 800 }, part: "receipt" },
      { expense: { did: "changed", category: "tolls", cents: 800, wasCents: 800 }, part: "receipt" },
      { expense: { did: "removed", category: "tolls", cents: 800, wasCents: null } },
    ]);
    expect(JSON.stringify(log.items)).not.toContain("Garage");
  });

  it("EXP-02 EXP-03 takes miles and expenses until they are paid: a consultant's change after approval goes back to review, the office's does not (D-164)", async () => {
    const db = <T extends Record<string, unknown>>(q: ReturnType<typeof sql>) => withTenant(t.app.db, { tenantId }, (tx) => tx.execute<T>(q));
    const typedVisit = { clientId, authorizationId, staffId: consultant, day: inDays(-2), start: "10:00", end: "11:00", place: { place: "on_site" }, details: { servicesPerformed: "Practised waiting.", additionalDetails: null, answers: {} }, different: true };
    const added = await json<VisitDetail>(await call("/visits", { method: "POST", body: typedVisit }));
    const made = await json<VisitDetail>(await call(`/visits/${added.id}/submit`, { method: "POST" }));
    expect(made).toMatchObject({ status: "submitted", trip: null, expenses: [], costsLock: null });
    const miles = (claimedMiles: number, staff?: string) => call(`/visits/${made.id}/mileage`, { method: "PUT", body: { claimedMiles }, ...(staff ? { staff } : {}) });

    // Nobody checked in, so no miles were worked out: typed ones owe no reason, in review too.
    const inReview = await json<VisitDetail>(await miles(12.7, consultant));
    expect(inReview).toMatchObject({ status: "submitted", trip: { from: "typed", claimedMiles: 12.7, calculatedMiles: null, editReason: null } });
    expect(inReview.flags.map((f) => f.code)).toEqual(["TIMES_TYPED"]);
    const milesRow = (await json<AuditLog>(await call(`/settings/audit?client=${clientId}&size=100`))).items.find((e) => e.entityId === made.id && e.detail.miles);
    expect(milesRow).toMatchObject({ actor: { id: consultant }, action: "update", detail: { miles: { now: 12.7, was: null } } });

    const owner = (await json<StaffDetail>(await call("/staff", { method: "POST", body: { name: "Olive Owner", email: "owner-costs@demo.example.test", roles: ["owner"], title: "Owner" } }))).id;
    const used = async () => Number((await db<{ n: string }>(sql`select units_used as n from app.authorizations where id = ${authorizationId}`))[0]!.n);
    const before = await used();
    const approve = async () => expect((await json<VisitDetail>(await call(`/visits/${made.id}/approve`, { method: "POST", body: {}, staff: owner }))).status).toBe("approved");
    await approve();
    expect(await used()).toBe(before + made.units!);

    // The office's change leaves it approved.
    const office = await json<VisitDetail>(await upload(`/visits/${made.id}/expenses`, { category: "parking", amount: "8" }, owner));
    expect(office).toMatchObject({ status: "approved", expenses: [{ category: "parking", amountCents: 800 }] });
    // The consultant's puts it back in review, and its units come off the authorization until it is approved again.
    const again = await json<VisitDetail>(await miles(0, consultant));
    expect(again).toMatchObject({ status: "submitted", trip: { claimedMiles: 0, editReason: null } });
    expect(again.history.at(-1)).toMatchObject({ decision: "reopened", by: { id: consultant } });
    expect(await used()).toBe(before);
    await approve();

    // Somebody else's visit stays closed to a consultant.
    const other = (await json<StaffDetail>(await call("/staff", { method: "POST", body: { name: "Other Consultant", email: "other-costs@demo.example.test", roles: ["consultant"], title: "Consultant" } }))).id;
    expect((await miles(3, other)).status).toBeGreaterThanOrEqual(400);

    // D-175: billed is not paid. The consultant still adds the miles of a detour, and the visit stays on its invoice.
    const [invoice] = await db<{ id: string }>(sql`insert into app.invoices (regional_center_id, month, lines, units, amount_cents, entered_on)
      select k.regional_center_id, '2020-01-01', 1, 1, 100, current_date from app.clients k where k.id = ${clientId} returning id`);
    const [line] = await db<{ id: string }>(sql`insert into app.invoice_lines (invoice_id, client_id, authorization_id, days, units, amount_cents)
      values (${invoice!.id}, ${clientId}, ${authorizationId}, '[{"day":"2020-01-03","units":1}]'::jsonb, 1, 100) returning id`);
    await db(sql`update app.visits set invoice_line_id = ${line!.id} where id = ${made.id}`);
    const usedBilled = await used();
    const detour = await json<VisitDetail>(await miles(22.7, consultant));
    expect(detour).toMatchObject({ status: "billed", costsLock: null, trip: { claimedMiles: 22.7 } });
    expect(await used()).toBe(usedBilled);

    // Paid: nobody, neither here nor straight in the database.
    const [period] = await db<{ id: string }>(sql`insert into app.pay_periods (starts_on, ends_on) values ('2020-01-01', '2020-01-14') returning id`);
    await db(sql`update app.visits set pay_period_id = ${period!.id} where id = ${made.id}`);
    expect((await json<VisitDetail>(await call(`/visits/${made.id}`))).costsLock).toBe("paid");
    expect(await message(await miles(5, owner))).toMatch(/payroll file/);
    expect(await message(await upload(`/visits/${made.id}/expenses`, { category: "tolls", amount: "2" }, owner))).toMatch(/payroll file/);
    await expect(db(sql`delete from app.visit_expenses where visit_id = ${made.id}`)).rejects.toThrow();
  });
});

describe("facility session mileage (Q-29)", () => {
  it("EXP-01 VISIT-10 pays the drive to a facility session and starts the next trip there, unless the agency turns it off", async () => {
    const driver = (
      await json<StaffDetail>(await call("/staff", { method: "POST", body: { name: "Drive Consultant", email: "drive1@demo.example.test", roles: ["consultant"], title: "Consultant" } }))
    ).id;
    // Their day starts about 7 miles south of the facility.
    await withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`update app.staff set start_lat = ${PLACE.lat - 0.1}, start_lng = ${PLACE.lng} where id = ${driver}`));
    const now = (table: "facility_sessions" | "visits", id: string) =>
      withTenant(t.app.db, { tenantId }, (tx) =>
        tx.execute(sql`update app.${sql.raw(table)} set scheduled_start = now() - interval '5 minutes', scheduled_end = now() + interval '40 minutes' where id = ${id}`),
      );
    const session = async (start: string) => {
      const s = await json<FacilitySession>(
        await call("/facility-sessions", { method: "POST", body: { facilityId, staffId: driver, service: "consulting", topic: "Staff coaching", day: inDays(8), start, end: `${start.slice(0, 2)}:45` } }),
      );
      await now("facility_sessions", s.id);
      return s.id;
    };
    const tripTo = (column: "session_id" | "visit_id", id: string) =>
      withTenant(t.app.db, { tenantId }, async (tx) =>
        (await tx.execute<{ from_kind: string; from_session_id: string | null; claimed_miles: string }>(
          sql`select from_kind, from_session_id, claimed_miles from app.trips where ${sql.raw(column)} = ${id}`,
        ))[0] ?? null,
      );
    const body = { point: near(30), deviceTime: new Date().toISOString() };

    const first = await session("09:00");
    expect((await call(`/facility-sessions/${first}/check-in`, { method: "POST", staff: driver, body })).status).toBe(200);
    const toSession = await tripTo("session_id", first);
    expect(toSession).toMatchObject({ from_kind: "home", from_session_id: null });
    expect(Number(toSession!.claimed_miles)).toBeGreaterThan(5);
    await call(`/facility-sessions/${first}/check-out`, { method: "POST", staff: driver, body });

    const visit = await json<VisitDetail>(
      await call("/visits", { method: "POST", body: { clientId, authorizationId, staffId: driver, day: inDays(8), start: "11:00", end: "11:45", location: "facility", facilityId } }),
    );
    await now("visits", visit.id);
    const checkedIn = await json<VisitDetail>(await call(`/visits/${visit.id}/check-in`, { method: "POST", staff: driver, body: { method: "site", ...body } }));
    expect(checkedIn.trip).toMatchObject({ from: "session", fromFacility: "Oak Street Home", fromClient: null });
    expect(await tripTo("visit_id", visit.id)).toMatchObject({ from_kind: "session", from_session_id: first });

    // EXP-02 D-175: a detour. The person who drove changes the session's miles with a reason, and a big change is flagged.
    const claim = (id: string, input: object, staff = driver) => call(`/facility-sessions/${id}/mileage`, { method: "PUT", staff, body: input });
    const before = await json<MySession>(await call(`/me/facility-sessions/${first}`, { staff: driver }));
    expect(before).toMatchObject({ milesPaid: true, costsLock: null, trip: { from: "home", editReason: null } });
    expect((await claim(first, { claimedMiles: 25 })).status).toBe(400);
    expect((await claim(first, { claimedMiles: 25, reason: "The road was closed" }, consultant)).status).toBe(400);
    const changed = await json<FacilitySession>(await claim(first, { claimedMiles: 25, reason: "The road was closed" }));
    expect(changed.flags.map((f) => f.code)).toContain("MILEAGE_EDITED");
    expect((await json<MySession>(await call(`/me/facility-sessions/${first}`, { staff: driver }))).trip).toMatchObject({ claimedMiles: 25, editReason: "The road was closed" });

    // Paid: closed, in the database too.
    await withTenant(t.app.db, { tenantId }, async (tx) => {
      const [period] = await tx.execute<{ id: string }>(sql`insert into app.pay_periods (starts_on, ends_on) values ('2020-02-01', '2020-02-14') returning id`);
      await tx.execute(sql`update app.facility_sessions set pay_period_id = ${period!.id} where id = ${first}`);
    });
    expect((await claim(first, { claimedMiles: 30, reason: "Another road" })).status).toBe(400);
    await expect(withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`update app.trips set claimed_miles = 1 where session_id = ${first}`))).rejects.toThrow();

    // Off: a session pays hours only, and makes no trip.
    expect((await call("/settings/rules", { method: "PATCH", body: { mileageFacilitySessions: false } })).status).toBe(200);
    const second = await session("13:00");
    await call(`/facility-sessions/${second}/check-in`, { method: "POST", staff: driver, body });
    expect(await tripTo("session_id", second)).toBeNull();
    expect((await claim(second, { claimedMiles: 5 })).status).toBe(400);
    await call("/settings/rules", { method: "PATCH", body: { mileageFacilitySessions: true } });
    // On again: miles nobody worked out can be typed.
    expect((await claim(second, { claimedMiles: 5 })).status).toBe(200);
    expect(Number((await tripTo("session_id", second))!.claimed_miles)).toBe(5);
  });

  it("EXP-01 EXP-02 D-175 an agency that does not pay for miles works none out and takes none, and keeps the ones recorded before", async () => {
    const off = (payMiles: boolean) => call("/settings/rules", { method: "PATCH", body: { payMiles } });
    const driver = (
      await json<StaffDetail>(await call("/staff", { method: "POST", body: { name: "No Miles Consultant", email: "nomiles@demo.example.test", roles: ["consultant"], title: "Consultant" } }))
    ).id;
    await withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`update app.staff set start_lat = ${PLACE.lat - 0.1}, start_lng = ${PLACE.lng} where id = ${driver}`));
    const booked = async (start: string) => {
      const v = await json<VisitDetail>(
        await call("/visits", { method: "POST", body: { clientId, authorizationId, staffId: driver, day: inDays(9), start: `${start}:00`, end: `${start}:45`, location: "facility", facilityId } }),
      );
      await withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`update app.visits set scheduled_start = now() - interval '5 minutes', scheduled_end = now() + interval '40 minutes' where id = ${v.id}`));
      return v.id;
    };
    const miles = (id: string, input: object) => call(`/visits/${id}/mileage`, { method: "PUT", staff: driver, body: input });
    const checkIn = async (id: string) =>
      json<VisitDetail>(await call(`/visits/${id}/check-in`, { method: "POST", staff: driver, body: { method: "site", point: near(30), deviceTime: new Date().toISOString() } }));
    const earlier = await booked("08");
    expect((await miles(earlier, { claimedMiles: 4 })).status).toBe(200);

    expect((await off(false)).status).toBe(200);
    expect((await json<Me>(await call("/me", { staff: driver }))).milesPaid).toBe(false);
    const visit = await booked("09");
    expect((await miles(visit, { claimedMiles: 4 })).status).toBe(400);
    expect(await checkIn(visit)).toMatchObject({ trip: null, milesPaid: false });
    expect(await json<VisitDetail>(await miles(earlier, { claimedMiles: 6 }))).toMatchObject({ milesPaid: false, trip: { claimedMiles: 6 } });
    expect((await json<MyBoard>(await call("/me/board", { staff: driver }))).trend.series.map((s) => s.metric)).toEqual(["hours", "visits", "on_time"]);
    await off(true);
  });
});

describe("community partners for the office (VISIT-17, D-111)", () => {
  const add = async (name: string, body: object = {}) => {
    const res = await call("/settings/facilities", { method: "POST", body: { name, type: "day_program", addressLine: "20 Fake Lane", city: "Clovis", zip: "93611", ...body } });
    expect(res.status).toBe(201);
    return json<FacilityAdded>(res);
  };
  const partners = async () => (await json<PartnerPlaces>(await call("/partners"))).items;
  const partner = async (id: string) => json<PartnerDetail>(await call(`/partners/${id}`));
  /** A session booked ahead, then moved back so its day has passed. */
  const missed = async (place: string, days: number, start = "09:00", end = "10:30") => {
    const booked = await json<FacilitySession>(
      await call("/facility-sessions", { method: "POST", body: { facilityId: place, staffId: consultant, service: "training", day: inDays(20 + days), start, end } }),
    );
    await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute(sql`update app.facility_sessions set scheduled_start = scheduled_start - make_interval(days => ${20 + 2 * days}), scheduled_end = scheduled_end - make_interval(days => ${20 + 2 * days}) where id = ${booked.id}`),
    );
    return booked.id;
  };
  const held = (id: string, body: object) => call(`/facility-sessions/${id}/held`, { method: "POST", body: { note: "The consultant told me by phone", ...body } });
  let place: string;
  let toFix: string;

  it("VISIT-10 VISIT-17 shows a session nobody checked in to, until the office says it took place", async () => {
    place = (await add("Juniper Day Program")).id;
    toFix = await missed(place, 3);
    const row = async () => (await partners()).find((p) => p.id === place)!;
    expect(await row()).toMatchObject({ assigned: [], unbilled: 0, schedule: { next: null, toFix: [{ id: toFix, status: "scheduled", staff: { name: "Site Consultant" }, scheduledStart: { day: inDays(-3), time: "09:00" } }] } });

    // The office types the times: not in the future, in order, and never without saying how it knows.
    expect(await message(await held(toFix, { day: inDays(1), start: "09:00", end: "10:00" }))).toBe("Choose a day and time that have passed");
    expect((await held(toFix, { day: inDays(-3), start: "10:00", end: "09:00" })).status).toBe(400);
    expect((await held(toFix, { day: inDays(-3), start: "09:00", end: "10:00", note: "" })).status).toBe(400);

    const done = await held(toFix, { day: inDays(-3), start: "09:05", end: "10:20" });
    expect(done.status).toBe(200);
    expect(await json<FacilitySession>(done)).toMatchObject({ status: "done", minutes: 75, overdue: false, verification: null, held: { note: "The consultant told me by phone" } });
    expect((await held(toFix, { day: inDays(-3), start: "09:05", end: "10:20" })).status).toBe(400);
    // Its work is done, and with no customer nobody can bill it: the list says so.
    expect(await row()).toMatchObject({ customer: null, unbilled: 1, schedule: { toFix: [] } });
  });

  it("VISIT-10 records a session held on another day on that day, and never over other work", async () => {
    const id = await missed(place, 5);
    expect(await message(await held(id, { day: inDays(-3), start: "10:00", end: "11:00" }))).toMatch(/already has a session at Juniper Day Program/);
    const moved = await json<FacilitySession>(await held(id, { day: inDays(-4), start: "13:00", end: "14:00" }));
    expect(moved).toMatchObject({ status: "done", scheduledStart: { day: inDays(-4), time: "13:00" }, checkIn: { day: inDays(-4), time: "13:00" } });
  });

  it("VISIT-10 leaves a session alone while its day lasts, and takes a cancel after it", async () => {
    const ahead = await json<FacilitySession>(await call("/facility-sessions", { method: "POST", body: { facilityId: place, staffId: consultant, service: "consulting", day: inDays(9), start: "09:00", end: "10:00" } }));
    expect(ahead.overdue).toBe(false);
    expect((await held(ahead.id, { day: inDays(-1), start: "09:00", end: "10:00" })).status).toBe(400);
    expect((await partners()).find((p) => p.id === place)!.schedule!.next).toEqual({ start: { day: inDays(9), time: "09:00" }, service: "consulting" });
    const id = await missed(place, 6);
    const off = await json<FacilitySession>(await call(`/facility-sessions/${id}`, { method: "PATCH", body: { status: "cancelled", cancelReason: "The home closed that day" } }));
    expect(off).toMatchObject({ status: "cancelled", overdue: false });
  });

  it("VISIT-10 finishes a session that was never checked out of, on the day of its check-in", async () => {
    const id = await missed(place, 7);
    await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute(sql`update app.facility_sessions set status = 'in_progress', check_in_at = scheduled_start + interval '2 minutes', verification = 'verified' where id = ${id}`),
    );
    expect((await held(id, { day: inDays(-6), start: "09:02", end: "10:30" })).status).toBe(400);
    expect(await json<FacilitySession>(await held(id, { day: inDays(-7), start: "09:02", end: "10:30" }))).toMatchObject({ status: "done", minutes: 88, verification: "verified" });
  });

  it("VISIT-17 BILL-07 adds a place that pays for itself in one step, and nothing when its customer can't be added", async () => {
    const made = await add("Poplar Day Program", { payer: { contactName: "Ines Rocha", email: "office@poplar.example.test" } });
    const one = await json<CustomerDetail>(await call(`/private-pay/customers/${made.customerId}`));
    expect(one).toMatchObject({ name: "Poplar Day Program", contactName: "Ines Rocha", email: "office@poplar.example.test", city: "Clovis", hasRates: false, places: [{ id: made.id }] });
    expect(made.items.find((f) => f.id === made.id)!.customer).toEqual({ id: made.customerId, name: "Poplar Day Program" });

    await call("/private-pay/customers", { method: "POST", body: { name: "Tamarack Services" } });
    const twice = await call("/settings/facilities", { method: "POST", body: { name: "Tamarack Services", type: "other", addressLine: "1 Main St", city: "Fresno", zip: "93721", payer: {} } });
    expect(twice.status).toBe(400);
    expect(await message(twice)).toMatch(/already a private-pay customer with that name/);
    expect((await partners()).map((p) => p.name)).not.toContain("Tamarack Services");
  });

  it("VISIT-17 names the individuals at a place, their consultant, and who to call", async () => {
    await call(`/clients/${clientId}`, { method: "PATCH", body: { facilityId: place } });
    await call(`/clients/${clientId}/team`, { method: "POST", body: { staffId: consultant, role: "consultant" } });
    for (const [name, houseManager] of [["Marisol Fixture", true], ["Renata Fixture", false]] as const) {
      await withTenant(t.app.db, { tenantId }, async (tx) => {
        await tx.execute(sql`insert into app.client_contacts (client_id, name, relationship, phone, house_manager) values (${clientId}, ${name}, 'facility', '(559) 555-0176', ${houseManager})`);
      });
    }
    await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute(sql`insert into app.facility_shifts (facility_id, contact_id, starts_at, ends_at, created_by_contact)
        select ${place}, r.id, now() - interval '1 hour', now() + interval '2 hours', m.id
        from app.client_contacts r, app.client_contacts m where r.name = 'Renata Fixture' and m.name = 'Marisol Fixture'`),
    );
    const one = await partner(place);
    expect(one.individuals).toMatchObject([{ id: clientId, firstName: "Fay", consultants: ["Site Consultant"] }]);
    expect(one.managers).toEqual([{ name: "Marisol Fixture", phone: "(559) 555-0176" }]);
    expect(one.onShift).toMatchObject([{ name: "Renata Fixture" }]);
    expect(one.incidents).toEqual({ open: [], last90: 0 });
    expect(one.visits).not.toBeNull();
  });

  it("VISIT-32 D-161 a private-pay customer's service logs are those of the people at the places it pays for", async () => {
    const logs = async (by: string) => json<ApprovalList>(await call(`/approvals?view=all&${by}`));
    const { id: customer } = await json<{ id: string }>(await call("/private-pay/customers", { method: "POST", body: { name: "Juniper Family Trust (fictional)" } }));
    await call(`/settings/facilities/${place}`, { method: "PATCH", body: { customerId: customer } });
    await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute(sql`insert into app.visits (client_id, staff_id, authorization_id, scheduled_start, scheduled_end, check_in_at, check_out_at, status)
        select ${clientId}, ${consultant}, ${authorizationId}, d, d + interval '1 hour', d, d + interval '1 hour', 'submitted' from (select now() - interval '20 days' as d) x`),
    );
    const theirs = await logs(`client=${clientId}`);
    expect(theirs.total).toBeGreaterThan(0);
    expect((await logs(`customer=${customer}`)).items.map((x) => x.id)).toEqual(theirs.items.map((x) => x.id));
    // The payer's own page counts them too.
    expect((await json<CustomerDetail>(await call(`/private-pay/customers/${customer}`))).places).toMatchObject([{ id: place, clients: 1 }]);
    expect((await logs("customer=00000000-0000-4000-8000-000000000000")).total).toBe(0);
  });

  it("PLAT-01 VISIT-17 leaves the schedule, assignments and incidents out for Billing, and is closed to consultants", async () => {
    const billing = (await json<StaffDetail>(await call("/staff", { method: "POST", body: { name: "Bill Fixture", email: "bill1@demo.example.test", roles: ["billing"], title: "Billing" } }))).id;
    const row = (await json<PartnerPlaces>(await call("/partners", { staff: billing }))).items.find((p) => p.id === place)!;
    expect(row).toMatchObject({ assigned: null, schedule: null });
    expect(row.unbilled).toBeGreaterThan(0);
    const one = await json<PartnerDetail>(await call(`/partners/${place}`, { staff: billing }));
    expect(one).toMatchObject({ visits: null, incidents: null });
    expect(one.individuals).toMatchObject([{ lastVisit: null, nextVisit: null }]);
    expect((await call("/partners", { staff: consultant })).status).toBe(403);
    expect((await held(toFix, {})).status).toBe(400);
  });
});

describe("facility hours (VISIT-10, D-127)", () => {
  /** Monday is 1, Sunday 7, as the week editor counts. */
  const weekday = (day: string) => ((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;
  const open = inDays(20);
  const shut = inDays(21);
  let programId: string;

  it("D-127 the office sets the hours a facility is open, a consultant can't, and booking shows them", async () => {
    const added = await json<FacilityAdded>(
      await call("/settings/facilities", { method: "POST", body: { name: "Pine Day Program", type: "day_program", addressLine: "30 Fake Lane", city: "Fresno", zip: "93721" } }),
    );
    programId = added.items.find((f) => f.name === "Pine Day Program")!.id;
    expect(added.items.find((f) => f.id === programId)!.hours).toEqual([]);
    const week = { windows: [{ weekday: weekday(open), starts: "08:00", ends: "15:00" }] };
    const saved = await call(`/settings/facilities/${programId}/hours`, { method: "PUT", body: week });
    expect(saved.status).toBe(200);
    expect(await json(saved)).toEqual({ ...week, zone: AGENCY });
    expect(await json(await call(`/settings/facilities/${programId}/hours`))).toEqual({ ...week, zone: AGENCY });
    expect((await call(`/settings/facilities/${programId}/hours`, { method: "PUT", body: { windows: [] }, staff: consultant })).status).toBe(403);
    expect((await call(`/settings/facilities/${programId}/hours`, { method: "PUT", body: { windows: [{ weekday: 1, starts: "15:00", ends: "08:00" }] } })).status).toBe(400);
    const options = await json<VisitOptions>(await call("/visits/options"));
    expect(options.facilities.find((f) => f.id === programId)!.hours).toEqual(week.windows);
    // A facility with no hours is open at any time.
    expect(options.facilities.find((f) => f.id === facilityId)!.hours).toEqual([]);
  });

  it("D-127 booking a visit there when it is closed asks first; open, or at home, it books", async () => {
    const book = (body: object) =>
      call("/visits", { method: "POST", body: { clientId, authorizationId, staffId: consultant, day: open, start: "09:00", end: "10:00", location: "facility", facilityId: programId, ...body } });
    const late = await book({ start: "15:30", end: "16:30" });
    expect(late.status).toBe(409);
    expect(await message(late)).toBe("Pine Day Program is closed at this time.");
    const closedDay = await book({ day: shut });
    expect(await message(closedDay)).toBe("Pine Day Program is closed at this time.");
    const home = await book({ day: shut, location: "home", facilityId: null });
    expect(home.status).toBe(201);
    const inside = await book({});
    expect(inside.status).toBe(201);
    const visit = await json<VisitDetail>(inside);
    // Moving it past closing asks first too.
    const moved = await call(`/visits/${visit.id}`, { method: "PATCH", body: { start: "14:30", end: "15:30" } });
    expect(await message(moved)).toBe("Pine Day Program is closed at this time.");
    for (const v of [visit.id, (await json<VisitDetail>(home)).id]) {
      await call(`/visits/${v}`, { method: "PATCH", body: { status: "cancelled", cancelReason: "Test clean-up" } });
    }
  });

  it("D-127 a weekly series counts the visits when the facility is closed", async () => {
    const series = await call("/visits/series", {
      method: "POST",
      body: { clientId, authorizationId, staffId: consultant, day: open, start: "11:00", end: "12:00", location: "facility", facilityId: programId, weekdays: [weekday(open), weekday(shut)], every: 1, count: 2 },
    });
    expect(series.status).toBe(409);
    expect(await message(series)).toContain("1 visit is at a time the facility is closed.");
  });

  it("D-127 booking a session there when it is closed asks first", async () => {
    const session = await call("/facility-sessions", {
      method: "POST",
      body: { facilityId: programId, staffId: consultant, service: "training", topic: "Evening training", day: open, start: "17:00", end: "18:00" },
    });
    expect(session.status).toBe(409);
    expect(await message(session)).toBe("Pine Day Program is closed at this time.");
  });
});
