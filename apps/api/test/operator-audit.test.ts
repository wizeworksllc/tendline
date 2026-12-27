// TEN-06, TEN-10: the operator audit log. Each change an operator makes through
// the console API writes exactly one row; operators read it, nobody else does,
// and nobody changes it. Synthetic agencies and operators only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import { memoryEmail } from "@tendline/adapter-email";
import { type BreakGlassPage, type OperatorEvent, type OperatorEventPage, type TenantDetail } from "@tendline/contracts";
import { createApp } from "../src/app.ts";

let t: TestDatabase;
const CONSOLE = "console.localhost";
const email = memoryEmail();
const ops = { admin: "", second: "", support: "" };
let demoId: string;
/** D-159: rows on a page, unless ?size= asks for more. */
const SIZE = 10;

const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true, consoleHost: CONSOLE, email });
const call = (path: string, as: string | null, init: { method?: string; body?: unknown; host?: string; headers?: Record<string, string> } = {}) =>
  app().request(`http://x/api/v1${path}`, {
    method: init.method ?? "GET",
    headers: { host: init.host ?? CONSOLE, "content-type": "application/json", ...(as ? { "x-tendline-dev-operator": as } : {}), ...init.headers },
    ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
  });
const json = <T>(res: Response) => res.json() as Promise<T>;
/** The database's own words when a statement is refused, or "" when it ran. */
const failure = (p: Promise<unknown>) => p.then(() => "", (e: Error) => String((e.cause as Error | undefined)?.message ?? e.message));

/** Every row, oldest first, straight from the table. */
const rows = async () =>
  (
    await t.owner.db.execute<{ id: string; action: string; operator_id: string; tenant_id: string | null; detail: Record<string, unknown> }>(
      sql`select id, action, operator_id, tenant_id, detail from platform.operator_events order by at, id`,
    )
  ).map((r) => ({ id: r.id, row: { action: r.action, operator: r.operator_id, tenant: r.tenant_id, detail: r.detail } }));

/** Runs a change and returns the rows it wrote. */
const change = async (fn: () => Response | Promise<Response>, status = [200, 201, 204]) => {
  const before = new Set((await rows()).map((r) => r.id));
  const res = await fn();
  expect(status, await res.clone().text()).toContain(res.status);
  return (await rows()).filter((r) => !before.has(r.id)).map((r) => r.row);
};

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({
    ownerUrl: t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner"),
    tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)),
    withLocalDomains: true,
  });
  demoId = (await resolveTenant(t.app.db, "app.demo.localhost"))!.tenantId;
  const add = async (name: string, mail: string, roles: string) =>
    (await t.owner.db.execute<{ id: string }>(sql`insert into platform.operators (name, email, roles) values (${name}, ${mail}, ${roles}::text[]) returning id`))[0]!.id;
  ops.admin = await add("Ines Admin", "ines@ops.example.test", "{platform_admin}");
  ops.second = await add("Omar Second", "omar@ops.example.test", "{platform_admin}");
  ops.support = await add("Lupe Support", "lupe@ops.example.test", "{platform_support}");
});
afterAll(async () => {
  await t?.drop();
});

describe("operator audit log (TEN-06, TEN-10)", () => {
  let tenantId: string;

  it("TEN-06 records each tenant, address and Owner change as one row in the acting operator's name", async () => {
    const created = await change(() =>
      call("/platform/tenants", ops.admin, { method: "POST", body: { slug: "valleyoak", name: "Valley Oak Behavior", defaultLanguage: "en", timeZone: "America/Los_Angeles" } }),
    );
    // TEN-02: its four addresses under Tendline's name come with it, in the same row, which names them (C10).
    expect(created).toHaveLength(1);
    expect(created[0]).toMatchObject({ action: "tenant_created", operator: ops.admin });
    expect(created[0]!.detail).toEqual({ hosts: ["app.valleyoak.localhost", "field.valleyoak.localhost", "portal.valleyoak.localhost", "valleyoak.localhost"] });
    tenantId = created[0]!.tenant!;

    expect(await change(() => call(`/platform/tenants/${tenantId}`, ops.admin, { method: "PATCH", body: { name: "Valley Oak Behavior Group" } }))).toEqual([
      { action: "tenant_renamed", operator: ops.admin, tenant: tenantId, detail: { from: "Valley Oak Behavior", to: "Valley Oak Behavior Group" } },
    ]);
    expect(await change(() => call(`/platform/tenants/${tenantId}`, ops.admin, { method: "PATCH", body: { plan: "Option B" } }))).toEqual([
      { action: "plan_changed", operator: ops.admin, tenant: tenantId, detail: { from: null, to: "Option B" } },
    ]);
    expect(await change(() => call(`/platform/tenants/${tenantId}`, ops.admin, { method: "PATCH", body: { flags: { ai_pack: true } } }))).toEqual([
      { action: "flag_changed", operator: ops.admin, tenant: tenantId, detail: { flag: "ai_pack", on: true } },
    ]);
    // Sending a value it already has is not a change.
    expect(await change(() => call(`/platform/tenants/${tenantId}`, ops.admin, { method: "PATCH", body: { plan: "Option B", flags: { ai_pack: true } } }))).toEqual([]);

    const added = await change(() => call(`/platform/tenants/${tenantId}/domains`, ops.admin, { method: "POST", body: { host: "office.valleyoak.localhost", kind: "app" } }));
    expect(added).toEqual([{ action: "domain_added", operator: ops.admin, tenant: tenantId, detail: { host: "office.valleyoak.localhost", domainKind: "app" } }]);
    const second = await change(() => call(`/platform/tenants/${tenantId}/domains`, ops.admin, { method: "POST", body: { host: "staff.valleyoak.localhost", kind: "app" } }));
    expect(second.map((x) => x.action)).toEqual(["domain_added"]);
    const detail = await json<TenantDetail>(await call(`/platform/tenants/${tenantId}`, ops.admin));
    const other = detail.domains.find((d) => d.host === "staff.valleyoak.localhost")!;
    // TEN-02: a name under .localhost needs no DNS: it is connected when added. A check asked for is still logged.
    expect(await change(() => call(`/platform/domains/${other.id}/check`, ops.admin, { method: "POST", body: { manual: true } }))).toEqual([
      { action: "domain_checked", operator: ops.admin, tenant: tenantId, detail: { host: "staff.valleyoak.localhost", domainKind: "app", state: "connected" } },
    ]);
    expect((await change(() => call(`/platform/domains/${other.id}/primary`, ops.admin, { method: "POST" }))).map((x) => x.action)).toEqual(["domain_made_main"]);
    expect(await change(() => call(`/platform/domains/${other.id}`, ops.admin, { method: "DELETE" }))).toEqual([
      { action: "domain_removed", operator: ops.admin, tenant: tenantId, detail: { host: "staff.valleyoak.localhost", domainKind: "app" } },
    ]);

    // C10: who was invited: an Owner is the agency's staff, never a client.
    const invited = await change(() => call(`/platform/tenants/${tenantId}/owner`, ops.admin, { method: "POST", body: { name: "Rafael Owner", email: "Rafael@ValleyOak.example.test" } }));
    expect(invited).toEqual([{ action: "owner_invited", operator: ops.admin, tenant: tenantId, detail: { name: "Rafael Owner", email: "rafael@valleyoak.example.test" } }]);
    // C10: the connected addresses it went live on.
    const live = await change(() => call(`/platform/tenants/${tenantId}`, ops.admin, { method: "PATCH", body: { status: "active" } }));
    expect(live.map((x) => x.action)).toEqual(["went_live"]);
    expect([...(live[0]!.detail.hosts as string[])].sort()).toEqual(
      ["app.valleyoak.localhost", "field.valleyoak.localhost", "office.valleyoak.localhost", "portal.valleyoak.localhost", "valleyoak.localhost"],
    );

    // A refused change writes nothing.
    expect(await change(() => call(`/platform/tenants/${tenantId}`, ops.support, { method: "PATCH", body: { name: "Not allowed" } }), [403])).toEqual([]);
    expect(await change(() => call(`/platform/tenants/${tenantId}`, ops.admin, { method: "PATCH", body: { flags: { made_up: true } } }), [400])).toEqual([]);
  });

  it("TEN-10 records two-person requests and their decisions, without the reason", async () => {
    const asked = await change(() =>
      call("/platform/requests", ops.support, { method: "POST", body: { tenantId: demoId, kind: "break_glass", reason: "Worksheet totals look wrong for March", ticket: "SUP-204", access: "read", hours: 1 } }),
    );
    expect(asked).toHaveLength(1);
    const requestId = asked[0]!.detail.requestId as string;
    expect(asked[0]).toEqual({ action: "request_made", operator: ops.support, tenant: demoId, detail: { requestId, requestKind: "break_glass", access: "read", hours: 1 } });
    expect(JSON.stringify(asked)).not.toContain("Worksheet");

    expect(await change(() => call(`/platform/requests/${requestId}/approve`, ops.admin, { method: "POST" }))).toEqual([
      { action: "request_approved", operator: ops.admin, tenant: demoId, detail: { requestId, requestKind: "break_glass", access: "read", hours: 1 } },
    ]);
    expect((await change(() => call(`/platform/requests/${requestId}/end`, ops.support, { method: "POST" }))).map((x) => [x.action, x.operator])).toEqual([["access_ended", ops.support]]);

    const suspend = await change(() => call("/platform/requests", ops.admin, { method: "POST", body: { tenantId, kind: "suspend", reason: "Contract paused by the agency" } }));
    const suspendId = suspend[0]!.detail.requestId as string;
    expect(await change(() => call(`/platform/requests/${suspendId}/decline`, ops.second, { method: "POST" }))).toEqual([
      { action: "request_declined", operator: ops.second, tenant: tenantId, detail: { requestId: suspendId, requestKind: "suspend" } },
    ]);
    // Approving your own request is refused, and writes nothing.
    const again = await change(() => call("/platform/requests", ops.admin, { method: "POST", body: { tenantId, kind: "suspend", reason: "Contract paused by the agency" } }));
    expect(await change(() => call(`/platform/requests/${again[0]!.detail.requestId}/approve`, ops.admin, { method: "POST" }), [403])).toEqual([]);
  });

  it("TEN-06 records platform changes with no agency", async () => {
    // C10: a walkthrough answered names the agency that asked; the contact's own details stay on Walkthroughs.
    const [asked] = await t.owner.db.execute<{ id: string }>(
      sql`insert into platform.walkthrough_requests (name, email, agency) values ('Marisol Ybarra', 'marisol@harvestbehavior.example.test', 'Harvest Behavior Partners') returning id`,
    );
    expect(await change(() => call(`/platform/walkthroughs/${asked!.id}/answered`, ops.second, { method: "POST" }))).toEqual([
      { action: "walkthrough_answered", operator: ops.second, tenant: null, detail: { agency: "Harvest Behavior Partners" } },
    ]);
    const today = new Date().toISOString().slice(0, 10);
    expect(await change(() => call("/platform/restore-tests", ops.support, { method: "POST", body: { testedOn: today, passed: true, note: "Restored the nightly dump to a scratch server" } }))).toEqual([
      { action: "restore_test_logged", operator: ops.support, tenant: null, detail: { testedOn: today, passed: true } },
    ]);
  });

  it("TEN-06 shows the log to every operator, newest first, by agency and a page at a time", async () => {
    const all = await json<OperatorEventPage>(await call("/platform/audit?size=100", ops.support));
    expect(all.page).toBe(1);
    expect(all.items[0]).toMatchObject({ action: "restore_test_logged", operator: { name: "Lupe Support" }, tenant: null });
    const times = all.items.map((x) => Date.parse(x.at));
    expect([...times].sort((a, b) => b - a)).toEqual(times);
    expect(all.tenants.map((x) => x.slug)).toContain("valleyoak");

    const one = await json<OperatorEventPage>(await call(`/platform/audit?tenant=${tenantId}&size=100`, ops.support));
    expect(one.tenantId).toBe(tenantId);
    expect(one.items.every((x: OperatorEvent) => x.tenant?.id === tenantId)).toBe(true);
    expect(one.items.at(-1)).toMatchObject({ action: "tenant_created", operator: { name: "Ines Admin" }, tenant: { slug: "valleyoak" } });

    // Paging: fill past one page, then the second page picks up where the first stopped.
    for (let i = 0; i < SIZE; i++) await call(`/platform/tenants/${tenantId}`, ops.admin, { method: "PATCH", body: { plan: `Plan ${i}` } });
    const first = await json<OperatorEventPage>(await call(`/platform/audit?tenant=${tenantId}`, ops.admin));
    expect(first.items).toHaveLength(SIZE);
    expect(first.total).toBeGreaterThan(SIZE);
    expect(first.total).toBe(one.total + SIZE);
    const next = await json<OperatorEventPage>(await call(`/platform/audit?tenant=${tenantId}&page=2`, ops.admin));
    expect(next.page).toBe(2);
    expect(next.items.map((x) => x.id)).not.toContain(first.items.at(-1)!.id);
    const last = await json<OperatorEventPage>(await call(`/platform/audit?tenant=${tenantId}&page=${Math.ceil(first.total / SIZE)}`, ops.admin));
    expect(last.items.at(-1)!.action).toBe("tenant_created");
  });

  it("TEN-06 D-159 sorts the whole log, not the page, and takes the page sizes a list offers", async () => {
    const page = async (q: string) => json<OperatorEventPage>(await call(`/platform/audit?${q}`, ops.support));
    const oldest = await page("sort=when&size=25");
    const times = oldest.items.map((x) => Date.parse(x.at));
    expect([...times].sort((a, b) => a - b)).toEqual(times);
    expect(oldest.items).toHaveLength(Math.min(25, oldest.total));
    expect((await page("sort=operator")).items[0]!.operator.name).toBe("Ines Admin");
    expect((await page("sort=-operator")).items[0]!.operator.name).toBe("Omar Second");
    // A size or a sort no list offers is the usual one.
    expect((await page("size=7&sort=secret")).items.map((x) => x.id)).toEqual((await page("")).items.map((x) => x.id));
  });

  it("TEN-06 filters the log by kind of change and by operator, with the agency and a page at a time (C10)", async () => {
    const all = await json<OperatorEventPage>(await call("/platform/audit", ops.support));
    // Only operators who appear in the log are offered, by name.
    expect(all.operators.map((o) => o.name)).toEqual(["Ines Admin", "Lupe Support", "Omar Second"]);
    expect(all).toMatchObject({ action: null, operatorId: null });

    const renamed = await json<OperatorEventPage>(await call("/platform/audit?action=tenant_renamed", ops.support));
    expect(renamed.action).toBe("tenant_renamed");
    expect(renamed.total).toBe(1);
    expect(renamed.items.map((x) => x.action)).toEqual(["tenant_renamed"]);

    const bySupport = await json<OperatorEventPage>(await call(`/platform/audit?operator=${ops.support}&size=100`, ops.admin));
    expect(bySupport.operatorId).toBe(ops.support);
    expect(bySupport.items.length).toBeGreaterThan(0);
    expect(bySupport.items.every((x) => x.operator.id === ops.support)).toBe(true);
    expect(new Set(bySupport.items.map((x) => x.action))).toEqual(new Set(["request_made", "access_ended", "restore_test_logged"]));

    // All three together: Ines's plan changes to Valley Oak, two pages of them.
    const plans = await json<OperatorEventPage>(await call(`/platform/audit?tenant=${tenantId}&action=plan_changed&operator=${ops.admin}`, ops.support));
    expect(plans).toMatchObject({ tenantId, action: "plan_changed", operatorId: ops.admin, total: SIZE + 1 });
    expect(plans.items).toHaveLength(SIZE);
    expect(plans.items.every((x) => x.action === "plan_changed" && x.operator.id === ops.admin && x.tenant?.id === tenantId)).toBe(true);
    const rest = await json<OperatorEventPage>(await call(`/platform/audit?tenant=${tenantId}&action=plan_changed&operator=${ops.admin}&page=2`, ops.support));
    expect(rest.items).toHaveLength(1);
    expect(rest.items[0]!.detail).toEqual({ from: null, to: "Option B" });
    // A filter that matches nothing is an empty page, not an error.
    expect((await json<OperatorEventPage>(await call(`/platform/audit?tenant=${demoId}&action=plan_changed`, ops.support))).total).toBe(0);
    // An unknown kind or a malformed id is ignored, as an unknown agency is.
    const odd = await json<OperatorEventPage>(await call("/platform/audit?action=dropped_tables&operator=nobody", ops.support));
    expect(odd).toMatchObject({ action: null, operatorId: null, total: all.total });
  });

  it("TEN-06 keeps the log from anyone but an operator, and from every change", async () => {
    // Signed out, an unknown operator, an agency's staff member, or the agency's own address: no log.
    expect((await call("/platform/audit", null)).status).toBe(401);
    expect((await call("/platform/audit", "00000000-0000-4000-8000-000000000000")).status).toBe(401);
    const [person] = await withTenant(t.app.db, { tenantId: demoId }, (tx) =>
      tx.execute<{ id: string }>(sql`insert into app.staff (name, email, roles, title) values ('Nayeli Owner', 'nayeli@demo.example.test', '{owner}', 'Owner') returning id`),
    );
    expect((await call("/platform/audit", null, { headers: { "x-tendline-dev-staff": person!.id } })).status).toBe(401);
    expect((await call("/platform/audit", ops.admin, { host: "app.demo.localhost" })).status).toBe(404);
    // The app role sees no rows without an acting operator, and cannot write one in another operator's name.
    expect(await t.app.db.execute(sql`select id from platform.operator_events`)).toEqual([]);
    await expect(t.app.db.execute(sql`insert into platform.operator_events (operator_id, action) values (${ops.admin}, 'went_live')`)).rejects.toThrow();
    // Append-only, even for the owner.
    expect(await failure(t.owner.db.execute(sql`update platform.operator_events set action = 'went_live'`))).toMatch(/append-only/);
    expect(await failure(t.owner.db.execute(sql`delete from platform.operator_events`))).toMatch(/append-only/);
    // Break-glass still lists what the log points back to.
    expect((await json<BreakGlassPage>(await call("/platform/break-glass", ops.support))).recent.length).toBeGreaterThan(0);
  });
});
