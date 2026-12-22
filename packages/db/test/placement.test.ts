// TEN-09: an agency moves from the shared database to a dedicated one and
// back, and every service follows it with no code change. Synthetic data only.
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq, sql } from "drizzle-orm";
import { createTestDatabase, failureOf, type TestDatabase } from "../src/testing.ts";
import type { Db } from "../src/client.ts";
import { seedDev } from "../src/dev-seed/seed.ts";
import { importTenants } from "../src/import-tenants.ts";
import { moveTenant, purgeTenantCopy, type MoveReport } from "../src/move-tenant.ts";
import { domainsOf, mirrorUser, Placement, usePlacement } from "../src/placement.ts";
import { regionalCenters, tenants } from "../src/schema.ts";
import { withTenant } from "../src/tenant.ts";

let shared: TestDatabase;
let own: TestDatabase;
let tk: string;
let demo: string;
let moved: MoveReport;
const REF = "tk_own";

const options = () => ({ sharedOwnerUrl: shared.ownerUrl, ownerUrlFor: (ref: string) => (ref === REF ? own.ownerUrl : undefined), settleMs: 0 });

/** The agency is named, not left to row-level security: the owner has BYPASSRLS. */
async function count(db: Db, tenantId: string, table: string): Promise<number> {
  const [row] = await withTenant(db, { tenantId }, (tx) => tx.execute<{ n: number }>(sql`select count(*)::int as n from (select * from app.${sql.raw(table)}) x where x.tenant_id = ${tenantId}`));
  return row!.n;
}

beforeAll(async () => {
  [shared, own] = await Promise.all([createTestDatabase(), createTestDatabase()]);
  // The agencies' own files, then synthetic clients, visits, notes and the rest.
  await importTenants({ ownerUrl: shared.ownerUrl, tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)), withLocalDomains: true });
  const rows = await shared.owner.db.select().from(tenants);
  tk = rows.find((r) => r.slug === "tk")!.id;
  demo = rows.find((r) => r.slug === "demo")!.id;
  await seedDev(shared.ownerUrl, shared.appUrl, { tk: 6, demo: 4 });
  // A staff member with a sign-in: app.staff.user_id points into auth.user.
  const [user] = await shared.owner.db.execute<{ id: string }>(sql`insert into auth."user" (name, email) values ('Rae Test', 'rae@tk.test') returning id`);
  await withTenant(shared.owner.db, { tenantId: tk }, (tx) => tx.execute(sql`update app.staff set user_id = ${user!.id} where id = (select id from app.staff where tenant_id = ${tk} order by email limit 1)`));
}, 180_000);

afterAll(async () => {
  await Promise.all([shared?.drop(), own?.drop()]);
});

describe("the dev seed (PAY-01, EXP-01)", () => {
  it("PAY-01 EXP-01 gives exported pay periods made-up miles and mileage, the way check-out makes them", async () => {
    const [row] = await withTenant(shared.owner.db, { tenantId: demo }, (tx) =>
      tx.execute<{ miles: string; cents: number; trips: number }>(sql`select coalesce(sum(l.miles), 0) as miles, coalesce(sum(l.mileage_cents), 0)::int as cents,
        (select count(*)::int from app.trips where tenant_id = ${demo}) as trips from app.pay_export_lines l where l.tenant_id = ${demo}`),
    );
    expect(row!.trips).toBeGreaterThan(0);
    expect(Number(row!.miles)).toBeGreaterThan(0);
    expect(row!.cents).toBeGreaterThan(0);
  });

  it("PAY-01 EXP-01 an agency seeded before visits had trips gets them on the next seed, and its exported lines the miles", async () => {
    const paid = async () => {
      const r = (await withTenant(shared.owner.db, { tenantId: demo }, (tx) =>
        tx.execute<{ miles: string; cents: number; trips: number }>(sql`select coalesce(sum(miles), 0) as miles, coalesce(sum(mileage_cents), 0)::int as cents,
          (select count(*)::int from app.trips where tenant_id = ${demo}) as trips from app.pay_export_lines where tenant_id = ${demo}`),
      ))[0]!;
      return { miles: Number(r.miles), cents: r.cents, trips: r.trips };
    };
    const before = await paid();
    // As dev was before trips were seeded: no trips, and exported lines that pay no miles.
    await withTenant(shared.owner.db, { tenantId: demo }, async (tx) => {
      await tx.execute(sql`delete from app.trips where tenant_id = ${demo}`);
      await tx.execute(sql`update app.pay_export_lines set miles = 0, mileage_cents = 0 where tenant_id = ${demo}`);
    });
    expect(await paid()).toEqual({ miles: 0, cents: 0, trips: 0 });
    const lines = await seedDev(shared.ownerUrl, shared.appUrl, { tk: 6, demo: 4 });
    expect(lines.some((l) => l.startsWith("demo: made-up trips for"))).toBe(true);
    // The same miles and mileage as a first seed pays (trips before the oldest period are not filled again).
    const after = await paid();
    expect([after.miles, after.cents]).toEqual([before.miles, before.cents]);
    expect(after.trips).toBeGreaterThan(0);
    // Run again: nothing left to fill.
    expect((await seedDev(shared.ownerUrl, shared.appUrl, { tk: 6, demo: 4 })).some((l) => l.includes("made-up trips") || l.includes("miles put on"))).toBe(false);
  }, 180_000);
});

describe("moving an agency to its own database (TEN-09)", () => {
  it("copies every table, row for row, and switches the route", async () => {
    const before = await count(shared.app.db, tk, "visits");
    moved = await moveTenant({ ...options(), slug: "tk", to: REF });
    expect(moved.to).toBe(REF);
    expect(moved.tables.filter((t) => t.rows > 0).length).toBeGreaterThan(20);
    expect(moved.tables.find((t) => t.table === "visits")!.rows).toBe(before);
    const [row] = await shared.owner.db.execute<{ placement: string; database_ref: string; moving_since: string | null }>(
      sql`select placement, database_ref, moving_since from platform.tenants where id = ${tk}`,
    );
    expect(row).toEqual({ placement: "dedicated", database_ref: REF, moving_since: null });
  }, 120_000);

  it("withTenant on the shared connection now reads and writes the agency's own database", async () => {
    const p = new Placement(shared.app.db, { urlFor: (ref) => (ref === REF ? own.appUrl : undefined), ttlMs: 0 });
    usePlacement(shared.app.db, p);
    expect(await count(shared.app.db, tk, "clients")).toBe(await count(own.app.db, tk, "clients"));

    await withTenant(shared.app.db, { tenantId: tk }, (tx) => tx.insert(regionalCenters).values({ name: "Moved RC" }));
    const there = await withTenant(own.app.db, { tenantId: tk }, (tx) => tx.select().from(regionalCenters));
    const left = await withTenant(shared.owner.db, { tenantId: tk }, (tx) => tx.select().from(regionalCenters).where(eq(regionalCenters.tenantId, tk)));
    expect(there.map((r) => r.name)).toContain("Moved RC");
    expect(left.map((r) => r.name)).not.toContain("Moved RC");
  });

  it("leaves the other agency in the shared database", async () => {
    expect(await count(shared.app.db, demo, "clients")).toBeGreaterThan(0);
    expect(await count(own.app.db, demo, "clients")).toBe(0);
  });

  it("keeps sign-in in the shared database: the dedicated one holds a key only", async () => {
    const keys = await own.owner.db.execute<{ name: string; email: string }>(sql`select name, email from auth."user"`);
    expect(keys.length).toBe(1);
    expect(keys[0]!.name).toBe("key only");
    expect(keys[0]!.email).toMatch(/@key-only\.invalid$/);

    // A sign-in made after the move: addMember mirrors it before the staff row points to it.
    const [user] = await shared.owner.db.execute<{ id: string }>(sql`insert into auth."user" (name, email) values ('Lee Test', 'lee@tk.test') returning id`);
    await mirrorUser(shared.app.db, tk, user!.id);
    await withTenant(shared.app.db, { tenantId: tk }, (tx) => tx.execute(sql`update app.staff set user_id = ${user!.id} where id = (select id from app.staff where user_id is null order by email limit 1)`));
    expect(await count(shared.app.db, tk, "staff where user_id is not null")).toBe(2);
  });

  it("reads the agency's settings and addresses from the shared database", async () => {
    await shared.owner.db.execute(sql`update platform.tenants set time_zone = 'America/Denver' where id = ${tk}`);
    const [zone] = await withTenant(shared.app.db, { tenantId: tk }, (tx) => tx.execute<{ z: string }>(sql`select current_setting('TimeZone') as z`));
    expect(zone!.z).toBe("America/Denver");
    expect((await domainsOf(shared.app.db, tk)).map((d) => d.host)).toContain("app.tk.localhost");
  });

  it("while a move runs, reads work and changes are refused", async () => {
    await shared.owner.db.execute(sql`update platform.tenants set moving_since = now() where id = ${tk}`);
    try {
      expect(await count(shared.app.db, tk, "clients")).toBeGreaterThan(0);
      expect(await failureOf(withTenant(shared.app.db, { tenantId: tk }, (tx) => tx.insert(regionalCenters).values({ name: "Too soon" })))).toMatch(/read-only/);
    } finally {
      await shared.owner.db.execute(sql`update platform.tenants set moving_since = null where id = ${tk}`);
    }
  });

  it("purges the copy left behind, never the live one, keep-forever tables included", async () => {
    await expect(purgeTenantCopy({ ...options(), slug: "tk", from: REF })).rejects.toThrow(/never purged/);
    const removed = await purgeTenantCopy({ ...options(), slug: "tk", from: null });
    expect(removed.find((t) => t.table === "audit_events")!.rows).toBeGreaterThan(0);
    for (const table of ["clients", "visits", "audit_events", "individual_notes"]) expect(await count(shared.owner.db, tk, table)).toBe(0);
    expect(await count(shared.owner.db, demo, "clients")).toBeGreaterThan(0);
  });

  it("moves back to the shared database, and refuses a database that still holds a copy", async () => {
    const clients = await count(shared.app.db, tk, "clients");
    await moveTenant({ ...options(), slug: "tk", to: null });
    expect(await count(shared.owner.db, tk, "clients")).toBe(clients);
    expect(await count(shared.app.db, tk, "regional_centers where name = 'Moved RC'")).toBe(1);
    await expect(moveTenant({ ...options(), slug: "tk", to: REF })).rejects.toThrow(/already holds rows/);
  }, 120_000);
});
