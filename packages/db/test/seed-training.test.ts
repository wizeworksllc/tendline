// LMS-02: the dev seed gives staff synthetic courses, so My training has a
// course in each state to look at. PORTAL-04: the portal's facility contact is
// a house manager with staff, courses and a shift roster. Synthetic data only.
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq, sql } from "drizzle-orm";
import { createTestDatabase, type TestDatabase } from "../src/testing.ts";
import { seedDev } from "../src/dev-seed/seed.ts";
import { portalFacilityContact, portalHouseStaff, REVIEW_LOGIN, TRAINING_LOGIN } from "../src/dev-seed/names.ts";
import { seedHouse } from "../src/dev-seed/portal.ts";
import { seedFieldDay } from "../src/dev-seed/field.ts";
import { seedStaffTraining } from "../src/dev-seed/training.ts";
import { importTenants } from "../src/import-tenants.ts";
import { clientContacts, tenants } from "../src/schema.ts";
import { withTenant } from "../src/tenant.ts";

let db: TestDatabase;
let tk: string;

beforeAll(async () => {
  db = await createTestDatabase();
  await importTenants({ ownerUrl: db.ownerUrl, tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)), withLocalDomains: true });
  tk = (await db.owner.db.select().from(tenants)).find((r) => r.slug === "tk")!.id;
  await seedDev(db.ownerUrl, db.appUrl, { tk: 6, demo: 4 }, async () => {});
}, 180_000);

afterAll(async () => {
  await db?.drop();
});

describe("LMS-02 synthetic staff training", () => {
  it("LMS-02 gives the training consultant one course not started, one part done and one finished", async () => {
    const rows = await withTenant(db.app.db, { tenantId: tk }, (tx) =>
      tx.execute<{ key: string; lessons: number; done: number; finished: boolean }>(sql`
        select c.key,
          (select count(*)::int from app.course_lessons l where l.course_id = c.id and l.archived_at is null) as lessons,
          (select count(*)::int from app.lesson_completions lc where lc.enrollment_id = e.id) as done,
          e.completed_at is not null as finished
        from app.course_enrollments e
        join app.courses c on c.id = e.course_id
        join app.staff s on s.id = e.staff_id
        where s.name = ${TRAINING_LOGIN}
        order by c.key`),
    );
    expect(rows.map((r) => ({ ...r }))).toEqual([
      { key: "de-escalation-basics", lessons: 3, done: 0, finished: false },
      { key: "home-visit-safety", lessons: 2, done: 2, finished: true },
      { key: "parent-training", lessons: 4, done: 2, finished: false },
    ]);
  });

  it("LMS-02 gives nothing again on a second run, so progress made since is kept", async () => {
    expect(await withTenant(db.app.db, { tenantId: tk }, (tx) => seedStaffTraining(tx))).toBe(0);
  });
});

describe("PLAT-08 page review consultant", () => {
  it("PLAT-08 gives the page review consultant a facility session today, ahead and not checked in", async () => {
    const rows = await withTenant(db.app.db, { tenantId: tk }, (tx) =>
      tx.execute<{ status: string; checked_in: boolean; facility: string }>(sql`
        select fs.status, fs.check_in_at is not null as checked_in, f.name as facility
        from app.facility_sessions fs
        join app.facilities f on f.id = fs.facility_id
        join app.staff s on s.id = fs.staff_id
        where s.name = ${REVIEW_LOGIN} and fs.scheduled_start::date = current_date`),
    );
    expect(rows.length).toBe(1);
    expect({ ...rows[0] }).toMatchObject({ status: "scheduled", checked_in: false });
  });

  it("PLAT-08 adds nothing on a second run", async () => {
    expect(await withTenant(db.app.db, { tenantId: tk }, (tx) => seedFieldDay(tx, "tk", REVIEW_LOGIN, { visitNow: false, place: 2 }))).toBe(0);
  });
});

describe("PORTAL-04 house manager", () => {
  const her = portalFacilityContact.email;

  it("PORTAL-04 marks the facility contact house manager, also where an earlier seed left her unmarked", async () => {
    await withTenant(db.app.db, { tenantId: tk }, (tx) => tx.update(clientContacts).set({ houseManager: false }).where(eq(clientContacts.email, her)));
    expect(await withTenant(db.app.db, { tenantId: tk }, (tx) => seedHouse(tx))).toBeGreaterThan(0);
    const rows = await withTenant(db.app.db, { tenantId: tk }, (tx) =>
      tx.execute<{ house_manager: boolean }>(sql`select house_manager from app.client_contacts where email = ${her}`),
    );
    expect(rows.length).toBeGreaterThan(1);
    expect(rows.every((r) => r.house_manager)).toBe(true);
  });

  it("PORTAL-04 gives her home four staff on each of her residents, and nobody else a house manager mark", async () => {
    const rows = await withTenant(db.app.db, { tenantId: tk }, (tx) =>
      tx.execute<{ email: string; residents: number; managers: number }>(sql`
        select k.email, count(*)::int as residents, count(*) filter (where k.house_manager)::int as managers
        from app.client_contacts k
        where k.client_id in (select client_id from app.client_contacts where email = ${her}) and k.relationship = 'facility'
        group by k.email order by k.email`),
    );
    const residents = rows.find((r) => r.email === her)!.residents;
    expect(rows.map((r) => r.email).sort()).toEqual([her, ...portalHouseStaff.map((p) => p.email)].sort());
    expect(rows.every((r) => r.residents === residents)).toBe(true);
    expect(rows.filter((r) => r.managers > 0).map((r) => r.email)).toEqual([her]);
  });

  it("PORTAL-04 gives her two courses and her staff De-escalation basics in each state", async () => {
    const rows = await withTenant(db.app.db, { tenantId: tk }, (tx) =>
      tx.execute<{ email: string; key: string; done: number; finished: boolean }>(sql`
        select k.email, c.key, (select count(*)::int from app.lesson_completions l where l.enrollment_id = e.id) as done, e.completed_at is not null as finished
        from app.course_enrollments e
        join app.courses c on c.id = e.course_id
        join app.client_contacts k on k.id = e.contact_id
        where k.email like '%@facility.example.test'
        order by k.email, c.key`),
    );
    expect(rows.map((r) => ({ ...r }))).toEqual(
      [
        { email: her, key: "de-escalation-basics", done: 1, finished: false },
        { email: her, key: "parent-training", done: 4, finished: true },
        { email: portalHouseStaff[0].email, key: "de-escalation-basics", done: 3, finished: true },
        { email: portalHouseStaff[1].email, key: "de-escalation-basics", done: 2, finished: false },
        { email: portalHouseStaff[2].email, key: "de-escalation-basics", done: 0, finished: false },
        { email: portalHouseStaff[3].email, key: "de-escalation-basics", done: 3, finished: true },
      ].sort((a, b) => a.email.localeCompare(b.email) || a.key.localeCompare(b.key)),
    );
  });

  it("PORTAL-04 fills the roster round the clock from yesterday to a week ahead, someone on now and nobody twice at once", async () => {
    const [r] = await withTenant(db.app.db, { tenantId: tk }, (tx) =>
      tx.execute<{ week: number; now: number; clashes: number; people: number }>(sql`
        select
          (select count(*)::int from app.facility_shifts where starts_at::date between current_date and current_date + 6) as week,
          (select count(*)::int from app.facility_shifts where starts_at <= now() and ends_at > now()) as now,
          (select count(*)::int from app.facility_shifts a join app.facility_shifts b
             on a.contact_id = b.contact_id and a.id < b.id and a.starts_at < b.ends_at and b.starts_at < a.ends_at) as clashes,
          (select count(distinct contact_id)::int from app.facility_shifts) as people`),
    );
    expect({ ...r }).toEqual({ week: 21, now: 1, clashes: 0, people: portalHouseStaff.length });
  });

  it("PORTAL-04 adds nothing on a second run, so a reviewer's changes are kept", async () => {
    expect(await withTenant(db.app.db, { tenantId: tk }, (tx) => seedHouse(tx))).toBe(0);
  });
});
