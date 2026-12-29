// TEN-07 D-175: how the settings import starts the switches on Settings: Consultant app. Made-up agencies only.
import { cpSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { importTenants } from "../src/import-tenants.ts";
import { resolveTenant, withTenant } from "../src/tenant.ts";
import { createTestDatabase, type TestDatabase } from "../src/testing.ts";

let t: TestDatabase;
const dir = mkdtempSync(join(tmpdir(), "tenants-"));
const rules = (body: unknown) => writeFileSync(join(dir, "demo-agency", "settings", "rules.json"), JSON.stringify(body));
const load = () => importTenants({ ownerUrl: t.ownerUrl, tenantsDir: dir, withLocalDomains: true });
const saved = async (set?: ReturnType<typeof sql>) => {
  const { tenantId } = (await resolveTenant(t.app.db, "app.demo.localhost"))!;
  return withTenant(t.app.db, { tenantId }, async (tx) => {
    if (set) await tx.execute(set);
    return (await tx.execute(sql`select drive_times, pay_miles from app.agency_settings`))[0];
  });
};

beforeAll(async () => {
  cpSync(fileURLToPath(new URL("../../../tenants/demo-agency/", import.meta.url)), join(dir, "demo-agency"), { recursive: true });
  t = await createTestDatabase();
}, 60_000);
afterAll(async () => {
  await t?.drop();
  rmSync(dir, { recursive: true, force: true });
});

describe("the consultant app switches from an agency's file (D-175)", () => {
  it("TEN-07 fills a switch nobody has chosen, and never undoes one the agency chose", async () => {
    rules({ driveTimes: false });
    await load();
    expect(await saved()).toMatchObject({ drive_times: false, pay_miles: null });
    await saved(sql`update app.agency_settings set drive_times = true`);
    rules({ driveTimes: false, payMiles: false });
    await load();
    expect(await saved()).toMatchObject({ drive_times: true, pay_miles: false });
  });

  it("TEN-07 refuses a line it does not know", async () => {
    rules({ driveTime: false });
    await expect(load()).rejects.toThrow(/driveTime must be one of/);
  });
});
