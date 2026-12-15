import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import { createTestDatabase, failureOf, type TestDatabase } from "../src/testing.ts";
import { connect } from "../src/client.ts";
import { auditEvents, regionalCenters, tenantDomains, tenants } from "../src/schema.ts";
import { resolveTenant, withTenant } from "../src/tenant.ts";

let t: TestDatabase;
let tk: string;

beforeAll(async () => {
  t = await createTestDatabase();
  const [row] = await t.owner.db.insert(tenants).values({ slug: "tk", name: "T&K Test", status: "active" }).returning();
  tk = row!.id;
  await t.owner.db.insert(tenantDomains).values({ tenantId: tk, host: "app.tk.test", kind: "app", isPrimary: true, verifiedAt: new Date() });
  // TEN-02: an address whose DNS has not proven it is the agency's answers for no one.
  await t.owner.db.insert(tenantDomains).values({ tenantId: tk, host: "portal.tk.test", kind: "portal", isPrimary: true });
});
afterAll(async () => { await t?.drop(); });

describe("resolveTenant (TEN-02)", () => {
  it("finds the tenant from its host, ignoring case, port and trailing dot", async () => {
    for (const host of ["app.tk.test", "APP.TK.test", "app.tk.test:443", "app.tk.test."]) {
      expect(await resolveTenant(t.app.db, host)).toEqual({
        tenantId: tk, tenantSlug: "tk", tenantStatus: "active", domainKind: "app",
      });
    }
  });

  it("returns null for an unknown host", async () => {
    expect(await resolveTenant(t.app.db, "evil.example")).toBeNull();
  });

  it("TEN-02 returns null for an address not yet connected", async () => {
    expect(await resolveTenant(t.app.db, "portal.tk.test")).toBeNull();
  });

  it("is the only way in: without an operator (D-32) the app role reads no platform rows and writes none", async () => {
    expect(await t.app.db.select().from(tenants)).toEqual([]);
    expect(await t.app.db.select().from(tenantDomains)).toEqual([]);
    expect(await failureOf(t.app.db.insert(tenants).values({ slug: "sneaky", name: "Sneaky" }))).toMatch(/row-level security/);
  });
});

describe("withTenant (TEN-01)", () => {
  it("without a tenant: reads nothing and cannot write", async () => {
    await withTenant(t.app.db, { tenantId: tk }, (tx) => tx.insert(regionalCenters).values({ name: "Central Valley RC" }));
    expect(await t.app.db.select().from(regionalCenters)).toEqual([]);
    expect(await failureOf(t.app.db.insert(regionalCenters).values({ name: "x", tenantId: tk }))).toMatch(/row-level security/);
  });

  it("inside a tenant: reads and writes that tenant's rows, tenant_id filled in", async () => {
    const rows = await withTenant(t.app.db, { tenantId: tk }, (tx) => tx.select().from(regionalCenters));
    expect(rows.map((r) => [r.name, r.tenantId])).toEqual([["Central Valley RC", tk]]);
  });

  it("does not leak the tenant into the next transaction on the same connection", async () => {
    const one = connect(t.appUrl, { max: 1 });
    try {
      await withTenant(one.db, { tenantId: tk }, (tx) => tx.select().from(regionalCenters));
      expect(await one.db.select().from(regionalCenters)).toEqual([]);
    } finally {
      await one.close();
    }
  });

  it("rejects a tenant id that is not a UUID", async () => {
    await expect(withTenant(t.app.db, { tenantId: "1 or 1=1" }, async () => 1)).rejects.toThrow(/UUID/);
  });
});

describe("audit log is append-only (PLAT-03)", () => {
  it("accepts inserts and refuses updates and deletes, even to the owner", async () => {
    await withTenant(t.app.db, { tenantId: tk }, (tx) =>
      tx.insert(auditEvents).values({ actorType: "system", action: "create", entity: "regional_center" }),
    );
    const update = withTenant(t.app.db, { tenantId: tk }, (tx) => tx.update(auditEvents).set({ entity: "x" }));
    expect(await failureOf(update)).toMatch(/permission denied/);
    const ownerDelete = withTenant(t.owner.db, { tenantId: tk }, (tx) => tx.execute(sql`delete from app.audit_events`));
    expect(await failureOf(ownerDelete)).toMatch(/append-only/);
  });
});
