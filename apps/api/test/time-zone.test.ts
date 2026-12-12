// D-26: a moment is stored in UTC, shown on the reader's device clock, and a
// time the reader types is read on that same clock. The agency's zone stays
// the session TimeZone for money and legal days. Synthetic people only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import { cleanZone, type ClientDetail, type RegionalCenterDetail, type RegionalCenterSummary, type StaffDetail, type VisitDetail, type VisitList } from "@tendline/contracts";
import { createApp } from "../src/app.ts";

let t: TestDatabase;
let tenantId: string;
const host = "app.demo.localhost";
const AGENCY = "America/Los_Angeles";
const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true });
const call = (path: string, zone: string | null, init: { method?: string; body?: object } = {}) =>
  app().request(`http://x/api/v1${path}`, {
    method: init.method ?? "GET",
    headers: { host, "content-type": "application/json", ...(zone ? { "x-time-zone": zone } : {}) },
    ...(init.body ? { body: JSON.stringify(init.body) } : {}),
  });
const json = <T>(res: Response) => res.json() as Promise<T>;

/** A calendar day n days from the agency's today. */
const inDays = (n: number) => {
  const d = new Date(`${new Date().toLocaleDateString("en-CA", { timeZone: AGENCY })}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
/** A moment on a zone's clock, by the runtime's own zone rules: what the API must agree with. */
const clockIn = (at: Date, zone: string) => ({
  day: at.toLocaleDateString("en-CA", { timeZone: zone }),
  time: at.toLocaleTimeString("en-GB", { timeZone: zone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }),
});
const storedStart = async (id: string) => {
  const [row] = await withTenant(t.app.db, { tenantId }, (tx) =>
    tx.execute<{ at: string }>(sql`select to_char(scheduled_start at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as at from app.visits where id = ${id}`),
  );
  return new Date(row!.at);
};

let clientId: string;
let authorizationId: string;
let consultant: string;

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
  const bay = (await json<{ items: RegionalCenterSummary[] }>(await call("/settings/regional-centers", null))).items[0]!;
  const svc = (await json<RegionalCenterDetail>(await call(`/settings/regional-centers/${bay.id}`, null))).services[0]!;
  const client = await json<ClientDetail>(
    await call("/clients", null, { method: "POST", body: { firstName: "Zona", lastName: "Fixture", dob: "2014-02-01", regionalCenterId: bay.id, services: ["fbs"] } }),
  );
  const withAuth = await json<ClientDetail>(
    await call(`/clients/${client.id}/authorizations`, null, {
      method: "POST",
      body: { vendorServiceId: svc.id, number: "55500088", startDate: inDays(-10), endDate: inDays(30), unitsAuthorized: 40 },
    }),
  );
  clientId = client.id;
  authorizationId = withAuth.authorizations[0]!.id;
  consultant = (
    await json<StaffDetail>(await call("/staff", null, { method: "POST", body: { name: "Zone Consultant", email: "zone1@demo.example.test", roles: ["consultant"], title: "Consultant" } }))
  ).id;
});
afterAll(async () => {
  await t?.drop();
});

describe("the reader's clock (D-26)", () => {
  it("D-26 accepts only IANA zone names", () => {
    expect(cleanZone("America/Denver")).toBe("America/Denver");
    expect(cleanZone("America/Argentina/Buenos_Aires")).toBe("America/Argentina/Buenos_Aires");
    expect(cleanZone("UTC")).toBe("UTC");
    for (const bad of ["+05:00", "EST5EDT", "Not/AZone", "", null, undefined, "America/Denver; drop table x"]) expect(cleanZone(bad)).toBeNull();
  });

  it("D-26 withTenant sets the reader's zone and keeps the agency's as the session zone", async () => {
    const read = (zone: string | null) =>
      withTenant(t.app.db, { tenantId, zone }, async (tx) => {
        const [r] = await tx.execute<{ viewer: string; session: string }>(sql`select app.viewer_zone() as viewer, current_setting('TimeZone') as session`);
        return r!;
      });
    expect(await read("Asia/Tokyo")).toEqual({ viewer: "Asia/Tokyo", session: AGENCY });
    expect(await read(null)).toEqual({ viewer: AGENCY, session: AGENCY });
    expect(await read("+05:00")).toEqual({ viewer: AGENCY, session: AGENCY });
    // A name Postgres does not know is dropped, not an error.
    const dropped = await withTenant(t.app.db, { tenantId }, async (tx) => {
      const [r] = await tx.execute<{ viewer: string }>(sql`select app.set_viewer_zone('Mars/Olympus_Mons'), app.viewer_zone() as viewer`);
      return r!.viewer;
    });
    expect(dropped).toBe(AGENCY);
  });

  it("D-26 reads a booked time on the booker's clock and shows it on each reader's", async () => {
    const day = inDays(3);
    const res = await call("/visits", "America/New_York", {
      method: "POST",
      body: { clientId, authorizationId, staffId: consultant, day, start: "09:00", end: "10:00", location: "home" },
    });
    expect(res.status).toBe(201);
    const made = await json<VisitDetail>(res);
    // The booker sees what they typed.
    expect(made.scheduledStart).toEqual({ day, time: "09:00" });
    const at = await storedStart(made.id);
    expect(clockIn(at, "America/New_York")).toEqual({ day, time: "09:00" });
    for (const zone of ["America/Los_Angeles", "Asia/Tokyo", "Europe/London", "Pacific/Honolulu"]) {
      const seen = await json<VisitDetail>(await call(`/visits/${made.id}`, zone));
      expect(seen.scheduledStart).toEqual(clockIn(at, zone));
    }
    // No device zone: the agency's clock.
    expect((await json<VisitDetail>(await call(`/visits/${made.id}`, null))).scheduledStart).toEqual(clockIn(at, AGENCY));
    // A zone that is not a name: also the agency's.
    expect((await json<VisitDetail>(await call(`/visits/${made.id}`, "+09:00"))).scheduledStart).toEqual(clockIn(at, AGENCY));
  });

  it("D-26 lists a visit under the reader's own day", async () => {
    const day = inDays(5);
    const made = await json<VisitDetail>(
      await call("/visits", "America/New_York", {
        method: "POST",
        body: { clientId, authorizationId, staffId: consultant, day, start: "20:00", end: "21:00", location: "home" },
      }),
    );
    const at = await storedStart(made.id);
    const tokyo = clockIn(at, "Asia/Tokyo");
    expect(tokyo.day).not.toBe(day);
    const ids = async (d: string, zone: string) => (await json<VisitList>(await call(`/visits?day=${d}`, zone))).items.map((v) => v.id);
    expect(await ids(day, "America/New_York")).toContain(made.id);
    expect(await ids(tokyo.day, "Asia/Tokyo")).toContain(made.id);
    expect(await ids(day, "Asia/Tokyo")).not.toContain(made.id);
  });

  it("D-26 counts minutes from the stored moments, so a clock change does not add or lose an hour", async () => {
    const made = await json<VisitDetail>(
      await call("/visits", AGENCY, {
        method: "POST",
        body: { clientId, authorizationId, staffId: consultant, day: inDays(7), start: "08:00", end: "09:00", location: "home" },
      }),
    );
    // 1:30 to 3:30 on the night the clocks in California go forward is one hour.
    await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute(sql`update app.visits set check_in_at = '2026-03-08 01:30 America/Los_Angeles', check_out_at = '2026-03-08 03:30 America/Los_Angeles' where id = ${made.id}`),
    );
    const seen = await json<VisitDetail>(await call(`/visits/${made.id}`, AGENCY));
    expect(seen.checkIn).toEqual({ day: "2026-03-08", time: "01:30" });
    expect(seen.checkOut).toEqual({ day: "2026-03-08", time: "03:30" });
    expect(seen.minutes).toBe(60);
    expect(seen.scheduledMinutes).toBe(60);
  });

  it("D-26 names the clock in the visits spreadsheet", async () => {
    const res = await call(`/visits/export?from=${inDays(0)}&to=${inDays(10)}`, "Asia/Tokyo");
    const head = (await res.text()).replace(/^\uFEFF/, "").split("\r\n")[0]!;
    expect(head.startsWith("Date (Asia/Tokyo),Start (Asia/Tokyo),End (Asia/Tokyo),")).toBe(true);
  });
});
