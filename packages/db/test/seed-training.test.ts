// LMS-02: the dev seed gives staff synthetic courses, so My training has a
// course in each state to look at. Synthetic data only.
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import { createTestDatabase, type TestDatabase } from "../src/testing.ts";
import { seedDev } from "../src/dev-seed/seed.ts";
import { REVIEW_LOGIN, TRAINING_LOGIN } from "../src/dev-seed/names.ts";
import { seedFieldDay } from "../src/dev-seed/field.ts";
import { seedStaffTraining } from "../src/dev-seed/training.ts";
import { importTenants } from "../src/import-tenants.ts";
import { tenants } from "../src/schema.ts";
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
