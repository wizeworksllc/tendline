// TEN-06 PLAT-08 (page review C10): the seeded operator log carries the facts the
// console's Detail column shows. Synthetic data only.
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { inArray, sql } from "drizzle-orm";
import { createTestDatabase, type TestDatabase } from "../src/testing.ts";
import { seedDev } from "../src/dev-seed/seed.ts";
import { seedConsole } from "../src/dev-seed/console.ts";
import { importTenants } from "../src/import-tenants.ts";
import { syncPlatformCourses } from "../src/course-sync.ts";
import { operatorEvents, operators, tenants } from "../src/schema.ts";
import { withTenant } from "../src/tenant.ts";

let db: TestDatabase;
const FOUR = ["tenant_created", "went_live", "owner_invited", "walkthrough_answered"] as const;
const details = async () =>
  db.owner.db.select({ action: operatorEvents.action, detail: operatorEvents.detail }).from(operatorEvents).where(inArray(operatorEvents.action, [...FOUR]));

beforeAll(async () => {
  db = await createTestDatabase();
  await importTenants({ ownerUrl: db.ownerUrl, tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)), withLocalDomains: true });
  await seedDev(db.ownerUrl, db.appUrl, { tk: 2, demo: 2 });
  await db.owner.db.insert(operators).values([
    { name: "Avery Lane", email: "avery@ops.example.test", roles: ["platform_admin"] },
    { name: "Casey Moss", email: "casey@ops.example.test", roles: ["platform_admin"] },
    { name: "Riley Chen", email: "riley@ops.example.test", roles: ["platform_support"] },
  ]);
}, 180_000);

afterAll(async () => {
  await db?.drop();
});

describe("LMS-10 seeded Tendline courses", () => {
  it("LMS-10 makes one course for every agency and one draft, once, and the sync gives the first to staff by role", async () => {
    await seedConsole(db.owner.db);
    await seedConsole(db.owner.db);
    const rows = await db.owner.db.execute<{ title: string; live: boolean }>(sql`
      select coalesce(live, draft) -> 'title' ->> 'en' as title, live is not null as live from platform.courses order by 1`);
    expect(rows.map((r) => ({ ...r }))).toEqual([
      { title: "Get started in the app", live: true },
      { title: "Privacy basics", live: false },
    ]);
    const tk = (await db.owner.db.select().from(tenants)).find((r) => r.slug === "tk")!.id;
    await syncPlatformCourses(db.app.db, tk);
    const [mine] = await withTenant(db.app.db, { tenantId: tk }, (tx) =>
      tx.execute<{ lessons: number; kinds: string[] }>(sql`
        select count(*)::int as lessons, array_agg(distinct l.kind) as kinds from app.courses c join app.course_lessons l on l.course_id = c.id where c.platform_course_id is not null`),
    );
    expect({ ...mine }).toEqual({ lessons: 2, kinds: ["page"] });
  });
});

describe("TEN-06 PLAT-08 seeded operator log details", () => {
  it("TEN-06 PLAT-08 a fresh log gives each agency row and answered walkthrough its facts", async () => {
    await seedConsole(db.owner.db);
    const rows = await details();
    for (const a of FOUR) expect(rows.filter((r) => r.action === a).length).toBeGreaterThan(0);
    // An agency the seed gave no Owner has nobody to name; every other row has its facts.
    const [owners] = await db.owner.db.execute<{ n: number }>(sql`select count(*)::int as n from app.staff where 'owner' = any(roles)`);
    for (const r of rows.filter((x) => owners!.n > 0 || x.action !== "owner_invited")) expect(Object.keys(r.detail).length, r.action).toBeGreaterThan(0);
    expect(rows.find((r) => r.action === "went_live")!.detail.hosts?.length).toBeGreaterThan(0);
  });
});
