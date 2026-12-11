// TEN-06 to TEN-11 (D-32): the operator console's API. Synthetic agencies and
// operators only. Every answer is checked for client data it must not carry.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import { memoryEmail } from "@tendline/adapter-email";
import type { BreakGlassPage, TenantDetail, TenantList, UsagePage, WalkthroughList } from "@tendline/contracts";
import { createApp } from "../src/app.ts";

let t: TestDatabase;
const CONSOLE = "console.localhost";
const email = memoryEmail();
const ops: Record<"admin" | "second" | "support", string> = { admin: "", second: "", support: "" };
let demoId: string;

const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true, consoleHost: CONSOLE, email });
const call = (path: string, as: string | null, init: { method?: string; body?: unknown; host?: string } = {}) =>
  app().request(`http://x/api/v1${path}`, {
    method: init.method ?? "GET",
    headers: { host: init.host ?? CONSOLE, "content-type": "application/json", ...(as ? { "x-tendline-dev-operator": as } : {}) },
    ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
  });
const json = <T>(res: Response) => res.json() as Promise<T>;
const message = async (res: Response) => ((await res.json()) as { error: { message: string } }).error.message;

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
  ops.admin = await add("Ada Admin", "ada@ops.example.test", "{platform_admin}");
  ops.second = await add("Sam Second", "sam@ops.example.test", "{platform_admin}");
  ops.support = await add("Pat Support", "pat@ops.example.test", "{platform_support}");
  await withTenant(t.app.db, { tenantId: demoId }, (tx) =>
    tx.execute(sql`insert into app.staff (name, email, roles, title) values ('Olga Owner', 'olga@demo.example.test', '{owner}', 'Owner')`),
  );
});
afterAll(async () => {
  await t?.drop();
});

describe("operator console (TEN-06, D-32)", () => {
  it("TEN-06 answers only on the console address, and only to an operator", async () => {
    expect((await call("/platform/tenants", ops.admin, { host: "app.demo.localhost" })).status).toBe(404);
    expect((await call("/platform/tenants", null)).status).toBe(401);
    expect((await call("/platform/tenants", "00000000-0000-4000-8000-000000000000")).status).toBe(401);
    // The app role sees no platform rows without an operator.
    expect(await t.app.db.execute(sql`select id from platform.tenants`)).toEqual([]);
    expect(await t.app.db.execute(sql`select id from platform.operators`)).toEqual([]);
    // And the console address answers no agency route.
    expect((await call("/me", ops.admin)).status).toBe(404);
  });

  it("TEN-06 lists every agency with counts and addresses, and no client data", async () => {
    const res = await call("/platform/tenants", ops.support);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toContain("no-store");
    const list = await json<TenantList>(res);
    const demo = list.items.find((x) => x.slug === "demo")!;
    expect(demo).toMatchObject({ status: expect.any(String), host: expect.stringContaining("demo.localhost") });
    expect(demo.activeStaff).toBeGreaterThan(0);
    const clientNames = await withTenant(t.app.db, { tenantId: demoId }, (tx) => tx.execute<{ last_name: string }>(sql`select last_name from app.clients`));
    for (const c of clientNames) expect(JSON.stringify(list)).not.toContain(c.last_name);
  });

  it("TEN-07 adds an agency, its address and first Owner, then takes it live; support staff can't", async () => {
    const body = { slug: "riverbend", name: "Riverbend Care Partners", defaultLanguage: "en", timeZone: "America/Los_Angeles" };
    expect((await call("/platform/tenants", ops.support, { method: "POST", body })).status).toBe(403);
    expect(await message(await call("/platform/tenants", ops.admin, { method: "POST", body: { ...body, slug: "Bad Slug" } }))).toMatch(/short name/);
    const made = await json<TenantDetail>(await call("/platform/tenants", ops.admin, { method: "POST", body }));
    expect(made).toMatchObject({ slug: "riverbend", status: "onboarding", owners: 0, domains: [] });
    expect(await message(await call("/platform/tenants", ops.admin, { method: "POST", body }))).toMatch(/already uses/);

    expect(await message(await call(`/platform/tenants/${made.id}`, ops.admin, { method: "PATCH", body: { status: "active" } }))).toMatch(/staff app address/);
    const withHost = await json<TenantDetail>(await call(`/platform/tenants/${made.id}/domains`, ops.admin, { method: "POST", body: { host: "app.riverbend.localhost", kind: "app" } }));
    expect(withHost.domains).toEqual([expect.objectContaining({ host: "app.riverbend.localhost", kind: "app", isPrimary: true, verifiedAt: expect.any(String) })]);
    expect(await message(await call(`/platform/tenants/${made.id}/domains`, ops.admin, { method: "POST", body: { host: "app.demo.localhost", kind: "app" } }))).toMatch(/already uses/);
    expect(await message(await call(`/platform/tenants/${made.id}/domains`, ops.admin, { method: "POST", body: { host: "https://x", kind: "app" } }))).toMatch(/without https/);
    // TEN-02, MKT-01: Tendline's own names, from any environment, are never an agency's.
    for (const host of [CONSOLE, "www.localhost", "staging.localhost", "www.dev.localhost", "console.staging.localhost"]) {
      expect(await message(await call(`/platform/tenants/${made.id}/domains`, ops.admin, { method: "POST", body: { host, kind: "website" } })), host).toMatch(/Tendline's own/);
    }
    // The new address resolves to the new agency at once: no deploy (TEN-07).
    expect((await resolveTenant(t.app.db, "app.riverbend.localhost"))?.tenantId).toBe(made.id);

    expect(await message(await call(`/platform/tenants/${made.id}`, ops.admin, { method: "PATCH", body: { status: "active" } }))).toMatch(/first Owner/);
    const invited = await json<TenantDetail>(await call(`/platform/tenants/${made.id}/owner`, ops.admin, { method: "POST", body: { name: "Rita River", email: "rita@riverbend.example.test" } }));
    expect(invited.owners).toBe(1);
    // The console's page address uses the short name.
    expect((await json<TenantDetail>(await call("/platform/tenants/riverbend", ops.support))).id).toBe(made.id);
    expect((await call("/platform/tenants/no-such-agency", ops.support)).status).toBe(404);
    const live = await json<TenantDetail>(await call(`/platform/tenants/${made.id}`, ops.admin, { method: "PATCH", body: { status: "active", plan: "Option A", flags: { nfc_cards: true } } }));
    expect(live).toMatchObject({ status: "active", plan: "Option A", flags: { nfc_cards: true, ai_pack: false } });
    expect(await message(await call(`/platform/tenants/${made.id}`, ops.admin, { method: "PATCH", body: { flags: { made_up: true } } }))).toMatch(/Unknown add-on/);
    // A live agency keeps its staff app address.
    expect(await message(await call(`/platform/domains/${live.domains[0]!.id}`, ops.admin, { method: "DELETE" }))).toMatch(/keeps at least one/);
  });

  it("TEN-07 refuses a short name Tendline uses for its own addresses", async () => {
    const body = { name: "Some Agency", defaultLanguage: "en", timeZone: "America/Los_Angeles" };
    for (const slug of ["www", "console", "dev", "staging", "WWW"]) {
      const res = await call("/platform/tenants", ops.admin, { method: "POST", body: { ...body, slug } });
      expect(res.status, slug).toBe(400);
      expect(await message(res), slug).toMatch(/kept for Tendline/);
    }
  });

  it("TEN-06 suspends only with a second operator, and signs the agency out", async () => {
    const riverbend = (await json<TenantList>(await call("/platform/tenants", ops.admin))).items.find((x) => x.slug === "riverbend")!;
    expect(await message(await call("/platform/requests", ops.admin, { method: "POST", body: { tenantId: riverbend.id, kind: "suspend", reason: "short" } }))).toMatch(/at least 10/);
    expect((await call("/platform/requests", ops.admin, { method: "POST", body: { tenantId: riverbend.id, kind: "suspend", reason: "Contract ended on schedule" } })).status).toBe(201);
    expect(await message(await call("/platform/requests", ops.admin, { method: "POST", body: { tenantId: riverbend.id, kind: "suspend", reason: "Contract ended on schedule" } }))).toMatch(/already waits/);
    const waiting = (await json<TenantDetail>(await call(`/platform/tenants/${riverbend.id}`, ops.admin))).requests[0]!;
    expect(waiting).toMatchObject({ kind: "suspend", state: "waiting", requestedBy: { name: "Ada Admin" } });
    expect((await call(`/platform/requests/${waiting.id}/approve`, ops.admin, { method: "POST" })).status).toBe(403);
    expect((await call(`/platform/requests/${waiting.id}/approve`, ops.support, { method: "POST" })).status).toBe(403);
    expect((await call(`/platform/requests/${waiting.id}/approve`, ops.second, { method: "POST" })).status).toBe(200);
    expect((await json<TenantDetail>(await call(`/platform/tenants/${riverbend.id}`, ops.admin))).status).toBe("suspended");
    expect((await resolveTenant(t.app.db, "app.riverbend.localhost"))?.tenantStatus).toBe("suspended");
    // A decision is final, even in the database.
    await expect(t.owner.db.execute(sql`update platform.operator_requests set decision = 'declined' where id = ${waiting.id}`)).rejects.toThrow();
  });

  it("TEN-10 gives support access only with a reason, a second operator and a time limit, and tells the Owner", async () => {
    const ask = { tenantId: demoId, kind: "break_glass", reason: "Billing export fails for March", ticket: "SUP-118", access: "read", hours: 4 };
    expect(await message(await call("/platform/requests", ops.support, { method: "POST", body: { ...ask, hours: 48 } }))).toMatch(/how long/);
    expect((await call("/platform/requests", ops.support, { method: "POST", body: ask })).status).toBe(201);
    const page = await json<BreakGlassPage>(await call("/platform/break-glass", ops.support));
    const grant = page.open.find((x) => x.tenant.id === demoId)!;
    expect(grant).toMatchObject({ state: "waiting", access: "read", hours: 4, ticket: "SUP-118" });

    expect((await call(`/platform/requests/${grant.id}/approve`, ops.admin, { method: "POST" })).status).toBe(200);
    const running = (await json<BreakGlassPage>(await call("/platform/break-glass", ops.support))).open.find((x) => x.id === grant.id)!;
    expect(running.state).toBe("running");
    expect(new Date(running.endsAt!).getTime() - new Date(running.decidedAt!).getTime()).toBe(4 * 3_600_000);
    expect((await json<TenantList>(await call("/platform/tenants", ops.support))).openBreakGlass).toBe(1);

    const mail = email.sent.find((m) => m.to === "olga@demo.example.test")!;
    // The demo agency speaks Spanish by default, and this Owner chose no language of their own (PLAT-10).
    expect(mail.subject).toBe("El soporte de Tendline tiene acceso a su agencia");
    expect(mail.fromName).toBe("Tendline");
    expect(mail.text).toContain("Motivo: Billing export fails for March");
    const [audit] = await withTenant(t.app.db, { tenantId: demoId }, (tx) =>
      tx.execute<{ actor_type: string; detail: { reason: string } }>(sql`select actor_type, detail from app.audit_events where action = 'break_glass' order by at desc limit 1`),
    );
    expect(audit).toMatchObject({ actor_type: "platform", detail: { reason: "Billing export fails for March" } });

    expect((await call(`/platform/requests/${grant.id}/end`, ops.support, { method: "POST" })).status).toBe(200);
    const after = await json<BreakGlassPage>(await call("/platform/break-glass", ops.support));
    expect(after.recent.find((x) => x.id === grant.id)?.state).toBe("ended");
    // Only an approved grant can be ended, so nobody writes a decision and an end in one step.
    expect((await call("/platform/requests", ops.support, { method: "POST", body: ask })).status).toBe(201);
    const next = (await json<BreakGlassPage>(await call("/platform/break-glass", ops.support))).open.find((x) => x.state === "waiting")!;
    await expect(t.owner.db.execute(sql`update platform.operator_requests set ended_at = now() where id = ${next.id}`)).rejects.toThrow();
  });

  it("TEN-11 counts use per agency for a month, with totals", async () => {
    const usage = await json<UsagePage>(await call("/platform/usage", ops.support));
    expect(usage.months).toHaveLength(12);
    expect(usage.month).toBe(usage.months[0]);
    const demo = usage.items.find((x) => x.tenant.slug === "demo")!;
    expect(demo).toMatchObject({ visits: expect.any(Number), notesSigned: expect.any(Number), fileBytes: expect.any(Number), routeLookups: expect.any(Number) });
    expect(usage.totals.visits).toBe(usage.items.reduce((n, x) => n + x.visits, 0));
    // A suspended agency is still counted; a month not offered falls back to this one.
    expect(usage.items.map((x) => x.tenant.slug)).toContain("riverbend");
    expect((await json<UsagePage>(await call("/platform/usage?month=1999-01", ops.support))).month).toBe(usage.months[0]);
  });
});

describe("MKT-07 walkthrough requests", () => {
  const ask = (a: ReturnType<typeof createApp>, body: unknown) =>
    a.request("http://x/api/v1/walkthrough-requests", { method: "POST", headers: { host: "www.localhost", "content-type": "application/json" }, body: JSON.stringify(body) });
  const good = { name: "Rosa Diaz", email: "Rosa@Agency.example.test", agency: "Sunrise Behavior Services", phone: "", message: "We have 40 consultants." };

  it("MKT-07 saves a request from anyone, tells WizeWorks by email without the message, and shows it to operators only", async () => {
    const a = createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true, consoleHost: CONSOLE, email, walkthroughEmail: "hello@ops.example.test" });
    const before = email.sent.length;
    expect((await ask(a, good)).status).toBe(201);
    const mail = email.sent.slice(before);
    expect(mail).toHaveLength(1);
    expect(mail[0]).toMatchObject({ to: "hello@ops.example.test", replyTo: "rosa@agency.example.test", subject: "Walkthrough request: Sunrise Behavior Services" });
    expect(mail[0]!.text).not.toContain("40 consultants");
    expect(mail[0]!.html).not.toContain("40 consultants");
    expect(mail[0]!.text).toContain("Rosa Diaz at Sunrise Behavior Services asked for a walkthrough");

    expect((await call("/platform/walkthroughs", null)).status).toBe(401);
    const list = await json<WalkthroughList>(await call("/platform/walkthroughs", ops.support));
    expect(list.waiting).toBe(1);
    expect(list.items[0]).toMatchObject({ name: "Rosa Diaz", email: "rosa@agency.example.test", phone: null, agency: "Sunrise Behavior Services", message: "We have 40 consultants.", answered: null });
    // The app role reads nothing without an operator.
    expect((await t.app.db.execute(sql`select id from platform.walkthrough_requests`)).length).toBe(0);
  });

  it("MKT-07 marks a request answered once, in the operator's name", async () => {
    const [first] = (await json<WalkthroughList>(await call("/platform/walkthroughs", ops.admin))).items;
    expect((await call(`/platform/walkthroughs/${first!.id}/answered`, ops.support, { method: "POST" })).status).toBe(204);
    expect((await call(`/platform/walkthroughs/${first!.id}/answered`, ops.admin, { method: "POST" })).status).toBe(409);
    const list = await json<WalkthroughList>(await call("/platform/walkthroughs", ops.admin));
    expect(list.waiting).toBe(0);
    expect(list.items[0]!.answered).toMatchObject({ by: "Pat Support" });
  });

  it("MKT-07 says what to fix, keeps nothing from a robot, and limits one sender", async () => {
    const a = createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true, consoleHost: CONSOLE, email });
    expect(await message(await ask(a, { ...good, email: "not-an-email" }))).toMatch(/email address/);
    expect(await message(await ask(a, { ...good, agency: "" }))).toMatch(/agency/);
    expect(await message(await ask(a, { ...good, message: "x".repeat(2001) }))).toMatch(/2000/);
    const robot = await ask(a, { ...good, name: "Robot", website: "http://spam.example.test" });
    expect(robot.status).toBe(201);
    const names = (await json<WalkthroughList>(await call("/platform/walkthroughs", ops.admin))).items.map((x) => x.name);
    expect(names).not.toContain("Robot");
    for (let i = 0; i < 2; i++) await ask(a, good);
    expect((await ask(a, good)).status).toBe(429);
  });
});
