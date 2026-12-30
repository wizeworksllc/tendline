// VISIT-01, VISIT-02, VISIT-07, D-55: the seed puts right synthetic visits an
// earlier seed left wrong, on every run, so dev agrees without a wipe.
// Synthetic data only.
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import { metersBetween } from "@tendline/domain";
import { createTestDatabase, type TestDatabase } from "../src/testing.ts";
import { seedDev } from "../src/dev-seed/seed.ts";
import { repairVisits } from "../src/dev-seed/visits.ts";
import { repairMonthlyUnits } from "../src/dev-seed/monthly-units.ts";
import { seedPartnerServices } from "../src/dev-seed/partner-services.ts";
import { importTenants } from "../src/import-tenants.ts";
import { tenants } from "../src/schema.ts";
import { withTenant } from "../src/tenant.ts";

let db: TestDatabase;
let tk: string;
const run = <T>(fn: Parameters<typeof withTenant<T>>[2]) => withTenant(db.owner.db, { tenantId: tk }, fn);
const one = async <T>(q: ReturnType<typeof sql>) => (await run((tx) => tx.execute<T & Record<string, unknown>>(q)))[0]!;

beforeAll(async () => {
  db = await createTestDatabase();
  await importTenants({ ownerUrl: db.ownerUrl, tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)), withLocalDomains: true });
  tk = (await db.owner.db.select().from(tenants)).find((r) => r.slug === "tk")!.id;
  // Older dev data: the notes asked "Location of session" before the service log had its own (D-129, D-130).
  const place = { key: "location", label: "Location of session", kind: "choice", required: true, options: ["Home", "School", "Community", "Facility"] };
  await run((tx) => tx.execute(sql`insert into app.note_templates (service, name, version, fields)
    select distinct on (service) service, name, version + 1, jsonb_build_array(${JSON.stringify(place)}::jsonb) || fields
    from app.note_templates order by service, version desc`));
  await seedDev(db.ownerUrl, db.appUrl, { tk: 6, demo: 4 });
}, 180_000);

afterAll(async () => {
  await db?.drop();
});

describe("VISIT-01 VISIT-02 VISIT-07 D-55 repairing synthetic visits", () => {
  it("VISIT-01 VISIT-02 VISIT-07 D-55 puts each kind of wrong row right", async () => {
    // A passed home visit with its check-in 13 km away, booked as community while its note says Home.
    const passed = await one<{ id: string }>(sql`
      select v.id from app.visits v join app.individual_notes n on n.visit_id = v.id
      where v.location_type = 'home' and v.facility_id is null and v.flags = '[]'::jsonb and v.check_in_lat is not null
        and n.answers->>'location' = 'Home' limit 1`);
    await run((tx) => tx.execute(sql`update app.visits set check_in_lat = check_in_lat + 0.12, check_in_lng = check_in_lng + 0.12 where id = ${passed.id}`));
    await run((tx) => tx.execute(sql`update app.visits set location_type = 'community' where id = ${passed.id}`));
    // A booked visit three days ago that nobody checked into.
    const booked = await one<{ id: string }>(sql`select id from app.visits where status = 'scheduled' order by scheduled_start limit 1`);
    await run((tx) => tx.execute(sql`update app.visits set scheduled_start = (current_date - 3 + time '08:45')::timestamptz, scheduled_end = (current_date - 3 + time '09:45')::timestamptz where id = ${booked.id}`));
    // A visit at one minute past midnight, as a night seed run made.
    const night = await one<{ id: string }>(sql`select id from app.visits where status = 'scheduled' and id <> ${booked.id} limit 1`);
    await run((tx) => tx.execute(sql`update app.visits set scheduled_start = (current_date + time '00:01')::timestamptz, scheduled_end = (current_date + time '01:00')::timestamptz where id = ${night.id}`));

    expect(await run((tx) => repairVisits(tx, "tk"))).toBeGreaterThanOrEqual(4);

    const fixed = await one<{ lat: number; lng: number; home_lat: number; home_lng: number; place: string }>(sql`
      select v.check_in_lat::float8 as lat, v.check_in_lng::float8 as lng, c.address_lat::float8 as home_lat, c.address_lng::float8 as home_lng,
             v.location_type as place
      from app.visits v join app.clients c on c.id = v.client_id join app.individual_notes n on n.visit_id = v.id where v.id = ${passed.id}`);
    expect(metersBetween({ lat: fixed.lat, lng: fixed.lng }, { lat: fixed.home_lat, lng: fixed.home_lng })).toBeLessThan(150);
    expect(fixed.place).toBe("home");

    const missed = await one<{ status: string; missed_reason: string | null }>(sql`select status, missed_reason from app.visits where id = ${booked.id}`);
    expect(missed.status).toBe("missed");
    expect(missed.missed_reason).not.toBeNull();

    const moved = await one<{ at: string }>(sql`select to_char(scheduled_start, 'HH24:MI') as at from app.visits where id = ${night.id}`);
    expect(moved.at).toBe("10:00");
    const odd = await one<{ n: number }>(sql`select count(*)::int as n from app.visits where scheduled_start::time < time '07:30' or scheduled_start::time >= time '19:00'`);
    expect(odd.n).toBe(0);

    // A second run finds nothing more to do.
    expect(await run((tx) => repairVisits(tx, "tk"))).toBe(0);
  });
});

describe("AUTH-01 D-177 repairing synthetic units", () => {
  it("AUTH-01 D-177 gives an authorization seeded with a total its units for each month, once", async () => {
    const auth = await one<{ id: string; units: number }>(sql`
      select a.id, a.units_authorized::float8 as units from app.authorizations a join app.visits v on v.authorization_id = a.id
      join app.vendor_services s on s.id = a.vendor_service_id where s.unit = 'hour' and v.status = 'approved' limit 1`);
    // As an older seed left it: the total for six months.
    await run(async (tx) => {
      await tx.execute(sql`alter table app.authorizations disable trigger authorizations_protect`);
      await tx.execute(sql`update app.authorizations set units_authorized = ${auth.units * 6} where id = ${auth.id}`);
      await tx.execute(sql`alter table app.authorizations enable trigger authorizations_protect`);
    });
    expect(await run((tx) => repairMonthlyUnits(tx, "tk"))).toBeGreaterThanOrEqual(1);
    const months = await run((tx) =>
      tx.execute<{ units: number }>(sql`select sum(units)::float8 as units from app.visits where authorization_id = ${auth.id} and status not in ('cancelled', 'missed') group by to_char(scheduled_start, 'YYYY-MM')`),
    );
    const fixed = await one<{ units: number }>(sql`select units_authorized::float8 as units from app.authorizations where id = ${auth.id}`);
    expect(fixed.units).toBeLessThan(Math.max(...months.map((m) => m.units)) * 3);
    expect(fixed.units).toBeGreaterThan(0);
    // The next run changes nothing.
    expect(await run((tx) => repairMonthlyUnits(tx, "tk"))).toBe(0);
  });
});

describe("AUTH-01 D-179 synthetic community partner services", () => {
  it("AUTH-01 D-179 gives some partners a service with an authorization that has visits, once", async () => {
    const made = await one<{ services: number; auths: number; visits: number; centerless: number }>(sql`
      select (select count(*)::int from app.vendor_services where facility_id is not null) as services,
        (select count(*)::int from app.authorizations a join app.vendor_services s on s.id = a.vendor_service_id where s.facility_id is not null) as auths,
        (select count(*)::int from app.visits v join app.authorizations a on a.id = v.authorization_id join app.vendor_services s on s.id = a.vendor_service_id where s.facility_id is not null) as visits,
        (select count(*)::int from app.vendor_services where facility_id is not null and regional_center_id is not null) as centerless`);
    expect(made.services).toBeGreaterThan(0);
    expect(made.auths).toBe(made.services);
    expect(made.visits).toBeGreaterThan(0);
    expect(made.centerless).toBe(0);
    expect(await run((tx) => seedPartnerServices(tx, "tk"))).toBe(0);
  });
});
