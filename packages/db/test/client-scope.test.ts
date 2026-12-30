// PLAT-01: which clients each role sees (roles-and-permissions.md, "Data
// scope by role"), enforced by the database (0031_client_scope.sql).
// Synthetic people and clients only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { StaffRole } from "@tendline/contracts";
import { createTestDatabase, type TestDatabase } from "../src/testing.ts";
import { authorizations, clients, clientTeam, onCallShifts, regionalCenters, staff, tenants, vendorServices, visits } from "../src/schema.ts";
import { withTenant } from "../src/tenant.ts";

let t: TestDatabase;
let tk: string;
const people: Record<string, string> = {};
const kids: Record<string, string> = {};

beforeAll(async () => {
  t = await createTestDatabase();
  const [row] = await t.owner.db.insert(tenants).values({ slug: "tk", name: "T&K Test", status: "active" }).returning();
  tk = row!.id;
  await withTenant(t.app.db, { tenantId: tk }, async (tx) => {
    const [rc] = await tx.insert(regionalCenters).values({ name: "Scope RC (fictional)" }).returning();
    const person = async (key: string, roles: StaffRole[], supervisorId: string | null = null) => {
      const [s] = await tx
        .insert(staff)
        .values({ name: `Scope ${key}`, email: `${key}@scope.example.test`, roles, title: key, supervisorId })
        .returning();
      people[key] = s!.id;
    };
    await person("bcba", ["bcba"]);
    await person("supervised", ["consultant"], people.bcba);
    await person("loner", ["consultant"]);
    await person("crisis", ["crisis"]);
    await person("ops", ["operations"]);
    const client = async (key: string, extra: Partial<typeof clients.$inferInsert> = {}) => {
      const [c] = await tx
        .insert(clients)
        .values({ firstName: "Scope", lastName: key, dob: "2014-01-01", regionalCenterId: rc!.id, services: ["fbs"], ...extra })
        .returning();
      kids[key] = c!.id;
    };
    await client("owned", { bcbaId: people.bcba });
    await client("teamed");
    await client("crisisOnly", { services: ["crisis"] });
    await client("nobody");
    await client("visited");
    await tx.insert(clientTeam).values({ clientId: kids.teamed!, staffId: people.supervised!, role: "consultant" });
    const [svc] = await tx
      .insert(vendorServices)
      .values({ regionalCenterId: rc!.id, name: "Scope service", vendorNumber: "PX0001", serviceCode: "612", unit: "hour", kind: "fbs" })
      .returning();
    const [auth] = await tx
      .insert(authorizations)
      .values({ clientId: kids.visited!, vendorServiceId: svc!.id, number: "SCOPE1", startDate: "2026-01-01", endDate: "2027-12-31", unitsAuthorized: 40, unitsApproved: 40 })
      .returning();
    const soon = new Date(Date.now() + 2 * 86_400_000);
    await tx.insert(visits).values({
      clientId: kids.visited!, staffId: people.loner!, authorizationId: auth!.id, scheduledStart: soon, scheduledEnd: new Date(soon.getTime() + 3_600_000),
    });
    await tx.insert(onCallShifts).values({ staffId: people.crisis!, startsAt: new Date(Date.now() - 3_600_000), endsAt: new Date(Date.now() + 3_600_000) });
  });
});
afterAll(async () => { await t?.drop(); });

const seenBy = async (who: string, roles: StaffRole[]) => {
  const rows = await withTenant(t.app.db, { tenantId: tk, userId: people[who]!, roles }, (tx) => tx.select({ id: clients.id }).from(clients));
  return Object.entries(kids).filter(([, id]) => rows.some((r) => r.id === id)).map(([k]) => k).sort();
};

describe("client scope (PLAT-01)", () => {
  it("PLAT-01 shows Operations every client", async () => {
    expect(await seenBy("ops", ["operations"])).toEqual(["crisisOnly", "nobody", "owned", "teamed", "visited"]);
  });

  it("PLAT-01 shows a BCBA the clients they own and the clients of consultants they supervise", async () => {
    expect(await seenBy("bcba", ["bcba"])).toEqual(["owned", "teamed"]);
  });

  it("PLAT-01 shows a consultant only the clients on their team or with a visit booked for them", async () => {
    expect(await seenBy("supervised", ["consultant"])).toEqual(["teamed"]);
    expect(await seenBy("loner", ["consultant"])).toEqual(["visited"]);
  });

  it("PLAT-01 shows crisis staff on call every crisis client", async () => {
    expect(await seenBy("crisis", ["crisis"])).toEqual(["crisisOnly"]);
  });

  it("CRISIS-04 D-97 lets crisis staff on call read who is on a crisis client's team, and change nothing", async () => {
    await withTenant(t.app.db, { tenantId: tk }, (tx) => tx.insert(clientTeam).values({ clientId: kids.crisisOnly!, staffId: people.supervised!, role: "consultant" }));
    const onCall = { tenantId: tk, userId: people.crisis!, roles: ["crisis"] as StaffRole[] };
    const rows = await withTenant(t.app.db, onCall, (tx) => tx.select({ clientId: clientTeam.clientId, staffId: clientTeam.staffId }).from(clientTeam));
    expect(rows).toEqual([{ clientId: kids.crisisOnly, staffId: people.supervised }]);
    expect(await withTenant(t.app.db, onCall, (tx) => tx.update(clientTeam).set({ note: "Changed" }).returning({ id: clientTeam.id }))).toEqual([]);
    // The app never deletes a team row: leaving the team sets its last day.
    await expect(withTenant(t.app.db, onCall, (tx) => tx.delete(clientTeam))).rejects.toThrow();
    await expect(withTenant(t.app.db, onCall, (tx) => tx.insert(clientTeam).values({ clientId: kids.crisisOnly!, staffId: people.crisis!, role: "consultant" }))).rejects.toThrow();
    // A consultant who is not on call still reads only their own clients' teams.
    const loner = await withTenant(t.app.db, { tenantId: tk, userId: people.loner!, roles: ["consultant"] }, (tx) => tx.select({ clientId: clientTeam.clientId }).from(clientTeam));
    expect(loner).toEqual([]);
  });

  it("PLAT-01 shows nobody's clients to a person the database does not know", async () => {
    const rows = await withTenant(t.app.db, { tenantId: tk, userId: null, roles: ["consultant"] }, (tx) => tx.select().from(clients));
    expect(rows).toEqual([]);
  });

  it("PLAT-01 refuses a write to a client outside the person's scope", async () => {
    const changed = await withTenant(t.app.db, { tenantId: tk, userId: people.loner!, roles: ["consultant"] }, (tx) =>
      tx.update(clients).set({ lastName: "Changed" }).returning({ id: clients.id }),
    );
    expect(changed.map((r) => r.id)).toEqual([kids.visited]);
  });
});
