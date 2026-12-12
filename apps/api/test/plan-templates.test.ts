// CLIENT-03, PLAT-07: Settings: Plan templates. Synthetic data only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import type { ClientDetail, PlanDetail, PlanSectionTemplate, PlanTemplatesPage, RegionalCenterSummary, StaffDetail } from "@tendline/contracts";
import { createApp } from "../src/app.ts";

let t: TestDatabase;
const host = "app.demo.localhost";
const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true });
const send = (path: string, method = "GET", body?: object, headers: Record<string, string> = {}) =>
  app().request(`http://x/api/v1${path}`, { method, headers: { host, "content-type": "application/json", ...headers }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
const get = async <T>(path: string) => (await send(path)).json() as Promise<T>;
const ownerUrl = () => t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner");
const tenantsDir = () => fileURLToPath(new URL("../../../tenants/", import.meta.url));

let tenantId: string;
let clientId: string;
let owner: string;
const crisisOf = async () => (await get<PlanTemplatesPage>("/settings/plan-templates")).templates.find((x) => x.type === "crisis")!;
const body = (over: object = {}) => ({ name: "Crisis plan", nameEs: null, sections: [] as PlanSectionTemplate[], signerRoles: ["bcba"], reviewMonths: 12, ...over });

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({ ownerUrl: ownerUrl(), tenantsDir: tenantsDir(), withLocalDomains: true });
  tenantId = (await resolveTenant(t.app.db, host))!.tenantId;
  const center = (await get<{ items: RegionalCenterSummary[] }>("/settings/regional-centers")).items[0]!;
  clientId = ((await (
    await send("/clients", "POST", { firstName: "Plan", lastName: "Fixture", dob: "2011-03-03", regionalCenterId: center.id, services: ["crisis"], uci: "7300001" })
  ).json()) as ClientDetail).id;
  owner = ((await (
    await send("/staff", "POST", { name: "Oona Fixture", email: "oona.fixture@demo.example.test", roles: ["owner"], title: "Owner", region: "North", languages: ["en"] })
  ).json()) as StaffDetail).id;
});
afterAll(async () => {
  await t?.drop();
});

describe("Settings: Plan templates (CLIENT-03, PLAT-07)", () => {
  it("CLIENT-03 lists each plan type's template in order, as the setup file made it", async () => {
    const page = await get<PlanTemplatesPage>("/settings/plan-templates");
    expect(page.templates.length).toBeGreaterThan(0);
    const crisis = page.templates.find((x) => x.type === "crisis")!;
    expect(crisis.sections.length).toBeGreaterThan(0);
    expect(crisis.savedBy).toBeNull();
    expect(crisis.plans).toBe(0);
  });

  it("CLIENT-03 a save changes the template in place; a plan started before keeps its own sections", async () => {
    const before = await crisisOf();
    const plan = (await (await send("/plans", "POST", { clientId, type: "crisis" })).json()) as PlanDetail;
    expect((await crisisOf()).plans).toBe(1);

    const sections = [...before.sections, { key: "after_care", title: "After the crisis", kind: "list", hint: "  What happens next  ", es: { title: "Después de la crisis" } }];
    const res = await send("/settings/plan-templates/crisis", "PUT", body({ name: before.name, nameEs: before.nameEs, sections, signerRoles: ["bcba", "guardian", "guardian"], reviewMonths: 6 }), { "x-tendline-dev-staff": owner });
    expect(res.status).toBe(200);
    const after = (await res.json()) as PlanTemplatesPage;
    const crisis = after.templates.find((x) => x.type === "crisis")!;
    expect(crisis.sections.at(-1)).toEqual({ key: "after_care", title: "After the crisis", kind: "list", hint: "What happens next", es: { title: "Después de la crisis" } });
    expect(crisis.signerRoles).toEqual(["bcba", "guardian"]);
    expect(crisis.reviewMonths).toBe(6);
    expect(crisis.savedBy).toEqual({ id: owner, name: "Oona Fixture" });

    // The plan already started keeps the sections it was made with; a new client's plan gets the new one.
    const kept = (await (await send(`/plans/${plan.id}`)).json()) as PlanDetail;
    expect(kept.sections.map((s) => s.key)).not.toContain("after_care");
    const templates = (await get<{ items: Array<{ type: string; sections: PlanSectionTemplate[] }> }>("/plan-templates")).items;
    expect(templates.find((x) => x.type === "crisis")!.sections.map((s) => s.key)).toContain("after_care");

    const rows = await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute<{ action: string; detail: { kind: string } }>(sql`select action, detail from app.audit_events where entity = 'plan_template' order by at`),
    );
    expect(rows.map((r) => [r.action, r.detail.kind])).toEqual([["update", "crisis"]]);
  });

  it("CLIENT-03 refuses a save that changes nothing, a section whose kind changes, and broken sections", async () => {
    const now = await crisisOf();
    const same = body({ name: now.name, nameEs: now.nameEs, sections: now.sections, signerRoles: now.signerRoles, reviewMonths: now.reviewMonths });
    const unchanged = await send("/settings/plan-templates/crisis", "PUT", same);
    expect(unchanged.status).toBe(400);
    expect(((await unchanged.json()) as { error: { message: string } }).error.message).toMatch(/Nothing changed/);

    const turned = now.sections.map((s, i) => (i === 0 ? { ...s, kind: s.kind === "text" ? "list" : "text" } : s));
    const kind = await send("/settings/plan-templates/crisis", "PUT", { ...same, sections: turned });
    expect(kind.status).toBe(400);
    expect(((await kind.json()) as { error: { message: string } }).error.message).toMatch(/kind cannot change/);

    const bad: Array<[object, RegExp]> = [
      [{ sections: [] }, /at least one section/],
      [{ sections: [{ key: "a", title: "A", kind: "list", onCard: 2 }] }, /only a steps section/],
      [{ sections: [{ key: "a", title: "A", kind: "list", targets: true }] }, /only a table section/],
      [{ sections: [{ key: "a", title: "A", kind: "text" }, { key: "b", title: "a", kind: "text" }] }, /Two sections are called/],
      [{ sections: [{ key: "Bad key", title: "A", kind: "text" }] }, /no usable key/],
      [{ sections: [{ key: "a", title: "A", kind: "text", es: { hint: "Solo pista" } }] }, /Spanish title/],
      [{ sections: [{ key: "a", title: "A", kind: "text" }], reviewMonths: 0 }, /Review every/],
      [{ sections: [{ key: "a", title: "A", kind: "text" }], signerRoles: ["nobody"] }, /signer role/],
    ];
    for (const [over, message] of bad) {
      const res = await send("/settings/plan-templates/crisis", "PUT", body(over));
      expect(res.status, JSON.stringify(over)).toBe(400);
      expect(((await res.json()) as { error: { message: string } }).error.message).toMatch(message);
    }
    expect((await send("/settings/plan-templates/nope", "PUT", same)).status).toBe(404);
  });

  it("CLIENT-03 a type with no template can get its first; a second is refused", async () => {
    expect((await get<PlanTemplatesPage>("/settings/plan-templates")).templates.some((x) => x.type === "fbs")).toBe(false);
    const first = { type: "fbs", ...body({ name: "FBS plan", sections: [{ key: "goals", title: "Goals", kind: "list", required: true }], reviewMonths: null }) };
    const res = await send("/settings/plan-templates", "POST", first);
    expect(res.status).toBe(201);
    expect(((await res.json()) as PlanTemplatesPage).templates.find((x) => x.type === "fbs")).toMatchObject({ name: "FBS plan", reviewMonths: null, plans: 0 });
    expect((await send("/settings/plan-templates", "POST", first)).status).toBe(400);
    expect((await send("/settings/plan-templates", "POST", { ...first, type: "nope" })).status).toBe(400);
  });

  it("CLIENT-03 running the tenant import again leaves a template changed in the app as it is", async () => {
    const changed = await crisisOf();
    await importTenants({ ownerUrl: ownerUrl(), tenantsDir: tenantsDir(), withLocalDomains: true });
    const again = await crisisOf();
    expect(again.sections.map((s) => s.key)).toEqual(changed.sections.map((s) => s.key));
    expect(again.reviewMonths).toBe(6);
  });
});
