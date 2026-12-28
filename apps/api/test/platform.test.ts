// TEN-06 to TEN-11 (D-32): the operator console's API. Synthetic agencies and
// operators only. Every answer is checked for client data it must not carry.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createHash, randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { importTenants, resolveTenant, storedBytes, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import { memoryEmail } from "@tendline/adapter-email";
import { testModel } from "@tendline/adapter-model";
import type { BreakGlassPage, Me, PlatformHealth, SupportEntered, SupportLink, TenantDetail, TenantList, UsagePage, WalkthroughList } from "@tendline/contracts";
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
    // The main address once, then the others for the "+3" beside it.
    expect(demo.otherHosts).not.toContain(demo.host);
    expect(demo.activeStaff).toBeGreaterThan(0);
    const clientNames = await withTenant(t.app.db, { tenantId: demoId }, (tx) => tx.execute<{ last_name: string }>(sql`select last_name from app.clients`));
    for (const c of clientNames) expect(JSON.stringify(list)).not.toContain(c.last_name);
  });

  it("TEN-07 TEN-08 adds an agency, its address and first Owner, then takes it live with its own add-ons; support staff can't", async () => {
    const body = { slug: "riverbend", name: "Riverbend Care Partners", defaultLanguage: "en", timeZone: "America/Los_Angeles" };
    expect((await call("/platform/tenants", ops.support, { method: "POST", body })).status).toBe(403);
    expect(await message(await call("/platform/tenants", ops.admin, { method: "POST", body: { ...body, slug: "Bad Slug" } }))).toMatch(/short name/);
    const made = await json<TenantDetail>(await call("/platform/tenants", ops.admin, { method: "POST", body }));
    expect(made).toMatchObject({ slug: "riverbend", status: "onboarding", owners: 0 });
    // TEN-02: it answers on Tendline's names from the start, as seeded agencies do.
    expect(made.domains.map((d) => [d.host, d.kind, d.isPrimary, !!d.verifiedAt]).sort()).toEqual([
      ["app.riverbend.localhost", "app", true, true],
      ["field.riverbend.localhost", "field", true, true],
      ["portal.riverbend.localhost", "portal", true, true],
      ["riverbend.localhost", "website", true, true],
    ]);
    expect(await message(await call("/platform/tenants", ops.admin, { method: "POST", body }))).toMatch(/already uses/);

    // Without a staff app address it can't go live.
    await call(`/platform/domains/${made.domains.find((d) => d.kind === "app")!.id}`, ops.admin, { method: "DELETE" });
    expect(await message(await call(`/platform/tenants/${made.id}`, ops.admin, { method: "PATCH", body: { status: "active" } }))).toMatch(/staff app address/);
    const withHost = await json<TenantDetail>(await call(`/platform/tenants/${made.id}/domains`, ops.admin, { method: "POST", body: { host: "app.riverbend.localhost", kind: "app" } }));
    expect(withHost.domains).toEqual(expect.arrayContaining([expect.objectContaining({ host: "app.riverbend.localhost", kind: "app", isPrimary: true, verifiedAt: expect.any(String) })]));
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
    const live = await json<TenantDetail>(await call(`/platform/tenants/${made.id}`, ops.admin, { method: "PATCH", body: { status: "active", plan: "Option A", flags: { payroll_direct: true } } }));
    expect(live).toMatchObject({ status: "active", plan: "Option A", flags: { payroll_direct: true, ai_pack: false } });
    expect(await message(await call(`/platform/tenants/${made.id}`, ops.admin, { method: "PATCH", body: { flags: { made_up: true } } }))).toMatch(/Unknown add-on/);
    // A live agency keeps its staff app address.
    expect(await message(await call(`/platform/domains/${live.domains[0]!.id}`, ops.admin, { method: "DELETE" }))).toMatch(/keeps at least one/);
  });

  it("TEN-07 records when an agency goes live, and TEN-02 tells the agency's own domain from its Tendline address", async () => {
    const made = await json<TenantDetail>(await call("/platform/tenants", ops.admin, { method: "POST", body: { slug: "lakeside", name: "Lakeside Family Supports", defaultLanguage: "en", timeZone: "America/Los_Angeles" } }));
    expect(made).toMatchObject({ wentLiveAt: null, customDomain: false });
    // Under the console's own name (localhost here, tendline.app in production): not the agency's own domain.
    const row = async () => (await json<TenantList>(await call("/platform/tenants", ops.support))).items.find((x) => x.id === made.id)!;
    expect((await row()).customDomain).toBe(false);
    const own = await json<TenantDetail>(await call(`/platform/tenants/${made.id}/domains`, ops.admin, { method: "POST", body: { host: "www.lakesidesupports.example.org", kind: "website" } }));
    expect(own.customDomain).toBe(true);
    expect((await row()).customDomain).toBe(true);

    await call(`/platform/tenants/${made.id}/owner`, ops.admin, { method: "POST", body: { name: "Lou Lake", email: "lou@lakeside.example.test" } });
    const before = Date.now();
    const live = await json<TenantDetail>(await call(`/platform/tenants/${made.id}`, ops.admin, { method: "PATCH", body: { status: "active" } }));
    expect(new Date(live.wentLiveAt!).getTime()).toBeGreaterThanOrEqual(before - 1000);
    expect((await row()).wentLiveAt).toBe(live.wentLiveAt);
    // A later change leaves the moment alone.
    const renamed = await json<TenantDetail>(await call(`/platform/tenants/${made.id}`, ops.admin, { method: "PATCH", body: { plan: "Option B" } }));
    expect(renamed.wentLiveAt).toBe(live.wentLiveAt);
  });

  it("TEN-07 the first Owner's job title is in the agency's language", async () => {
    const made = await json<TenantDetail>(await call("/platform/tenants", ops.admin, { method: "POST", body: { slug: "puentes-prueba", name: "Puentes Prueba", defaultLanguage: "es", timeZone: "America/Los_Angeles" } }));
    const res = await call(`/platform/tenants/${made.id}/owner`, ops.admin, { method: "POST", body: { name: "Eva Prueba", email: "eva@puentes-prueba.example.test" } });
    expect(res.status).toBe(201);
    const [row] = await withTenant(t.app.db, { tenantId: made.id }, (tx) => tx.execute<{ title: string }>(sql`select title from app.staff where email = 'eva@puentes-prueba.example.test'`));
    expect(row!.title).toBe("Dueño");
  });

  it("TEN-08 the facility portal switch is on until an operator turns it off, and the change is logged", async () => {
    const demo = await json<TenantDetail>(await call(`/platform/tenants/${demoId}`, ops.support));
    expect(demo.flags).toMatchObject({ facility_portal: true, nfc_cards: false });
    // No model, phone system, payroll service or calendar here: the console warns that those add-ons do nothing yet.
    expect(demo.noProvider).toEqual(["ai_pack", "phone_integration", "payroll_direct", "calendar_sync"]);
    const withModel = createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true, consoleHost: CONSOLE, email, model: testModel() });
    const seen = await withModel.request(`http://x/api/v1/platform/tenants/${demoId}`, { headers: { host: CONSOLE, "x-tendline-dev-operator": ops.support } });
    expect((await json<TenantDetail>(seen)).noProvider).toEqual(["phone_integration", "payroll_direct", "calendar_sync"]);
    const off = await json<TenantDetail>(await call(`/platform/tenants/${demoId}`, ops.admin, { method: "PATCH", body: { flags: { facility_portal: false } } }));
    expect(off.flags.facility_portal).toBe(false);
    const on = await json<TenantDetail>(await call(`/platform/tenants/${demoId}`, ops.admin, { method: "PATCH", body: { flags: { facility_portal: true } } }));
    expect(on.flags.facility_portal).toBe(true);
    const [logged] = await t.owner.db.execute<{ n: number }>(sql`select count(*)::int as n from platform.operator_events where tenant_id = ${demoId} and action = 'flag_changed' and detail->>'flag' = 'facility_portal'`);
    expect(logged!.n).toBe(2);
  });

  it("TEN-10 names the platform admins who can approve a request, never the operator asking", async () => {
    const names = async (as: string) => (await json<BreakGlassPage>(await call("/platform/break-glass", as))).approvers.map((a) => a.name);
    expect(await names(ops.admin)).toEqual(["Sam Second"]);
    expect(await names(ops.second)).toEqual(["Ada Admin"]);
    // Support staff can ask but never approve, so they are never named.
    expect(await names(ops.support)).toEqual(["Ada Admin", "Sam Second"]);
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

  it("TEN-10 opens the agency's staff app for the operator who holds the grant, read only, audited as them, until it ends", async () => {
    const agency = (path: string, init: { method?: string; body?: unknown; cookie?: string } = {}) =>
      app().request(`http://x/api/v1${path}`, {
        method: init.method ?? "GET",
        headers: { host: "app.demo.localhost", "content-type": "application/json", ...(init.cookie ? { cookie: `tendline.support=${init.cookie}` } : {}) },
        ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
      });
    const ask = { tenantId: demoId, kind: "break_glass", reason: "Plan PDF does not open for one client", access: "read", hours: 1 };
    for (const left of (await json<BreakGlassPage>(await call("/platform/break-glass", ops.support))).open.filter((x) => x.tenant.id === demoId)) {
      await call(`/platform/requests/${left.id}/decline`, ops.admin, { method: "POST" });
    }
    expect((await call("/platform/requests", ops.support, { method: "POST", body: ask })).status).toBe(201);
    const grant = (await json<BreakGlassPage>(await call("/platform/break-glass", ops.support))).open.find((x) => x.state === "waiting" && x.tenant.id === demoId)!;
    // Not before it is approved, and only by the operator who asked.
    expect((await call(`/platform/requests/${grant.id}/open`, ops.support, { method: "POST" })).status).toBe(400);
    expect((await call(`/platform/requests/${grant.id}/approve`, ops.admin, { method: "POST" })).status).toBe(200);
    expect((await call(`/platform/requests/${grant.id}/open`, ops.admin, { method: "POST" })).status).toBe(403);
    const { url } = await json<SupportLink>(await call(`/platform/requests/${grant.id}/open`, ops.support, { method: "POST" }));
    expect(url).toMatch(/^https:\/\/app\.demo\.localhost\/support#[\w-]{43}$/);
    const ticket = url.split("#")[1]!;

    // The ticket works once, on this agency's staff address only.
    expect((await agency("/support/enter", { method: "POST", body: { ticket } })).status).toBe(200);
    expect((await agency("/support/enter", { method: "POST", body: { ticket } })).status).toBe(403);
    const { url: again } = await json<SupportLink>(await call(`/platform/requests/${grant.id}/open`, ops.support, { method: "POST" }));
    const entered = await json<SupportEntered>(await agency("/support/enter", { method: "POST", body: { ticket: again.split("#")[1] } }));
    expect(entered.access).toMatchObject({ requestId: grant.id, operatorName: "Pat Support", access: "read" });
    const token = entered.token;

    const me = await json<Me>(await agency("/me", { cookie: token }));
    expect(me).toMatchObject({ name: "Pat Support", title: "Tendline support", support: { access: "read", requestId: grant.id } });
    expect((await agency("/clients", { cookie: token })).status).toBe(200);
    const [seen] = await withTenant(t.app.db, { tenantId: demoId }, (tx) =>
      tx.execute<{ actor_type: string; actor_id: string; detail: { support?: string } }>(sql`select actor_type, actor_id, detail from app.audit_events where action = 'view' order by at desc limit 1`),
    );
    expect(seen).toMatchObject({ actor_type: "platform", actor_id: ops.support, detail: { support: grant.id } });
    const write = await agency("/settings/regional-centers", { method: "POST", cookie: token, body: { name: "Should not save" } });
    expect(write.status).toBe(403);
    expect(((await write.json()) as { error: { code: string } }).error.code).toBe("SUPPORT_READ_ONLY");
    // A support cookie means nothing on another agency's address.
    expect((await app().request("http://x/api/v1/me", { headers: { host: "app.tk.localhost", cookie: `tendline.support=${token}` } })).status).toBe(401);

    // Leaving ends this session; ending the grant ends every session.
    const { url: third } = await json<SupportLink>(await call(`/platform/requests/${grant.id}/open`, ops.support, { method: "POST" }));
    const other = (await json<SupportEntered>(await agency("/support/enter", { method: "POST", body: { ticket: third.split("#")[1] } }))).token;
    expect((await agency("/support/leave", { method: "POST", cookie: token })).status).toBe(200);
    expect((await agency("/me", { cookie: token })).status).toBe(401);
    expect((await json<Me>(await agency("/me", { cookie: other }))).support).toBeDefined();
    expect((await call(`/platform/requests/${grant.id}/end`, ops.support, { method: "POST" })).status).toBe(200);
    expect((await agency("/me", { cookie: other })).status).toBe(401);
    const events = await withTenant(t.app.db, { tenantId: demoId }, (tx) =>
      tx.execute<{ event: string }>(sql`select detail->>'event' as event from app.audit_events where action = 'break_glass' and detail->>'request' = ${grant.id} order by at`),
    );
    expect(events.map((e) => e.event)).toEqual(["opened", "opened", "opened", "left"]);
  });

  it("PLAT-01 TEN-10 ends support access after 15 minutes without use, and read-only support may still say it is there", async () => {
    const agency = (path: string, token: string, method = "GET") =>
      app().request(`http://x/api/v1${path}`, { method, headers: { host: "app.demo.localhost", "content-type": "application/json", cookie: `tendline.support=${token}` } });
    const code = async (res: Response) => ((await res.json()) as { error: { code: string } }).error.code;
    const ask = { tenantId: demoId, kind: "break_glass", reason: "Visit times show an hour off for one consultant", access: "read", hours: 1 };
    expect((await call("/platform/requests", ops.support, { method: "POST", body: ask })).status).toBe(201);
    const grant = (await json<BreakGlassPage>(await call("/platform/break-glass", ops.support))).open.find((x) => x.state === "waiting" && x.tenant.id === demoId)!;
    expect((await call(`/platform/requests/${grant.id}/approve`, ops.admin, { method: "POST" })).status).toBe(200);
    const { url } = await json<SupportLink>(await call(`/platform/requests/${grant.id}/open`, ops.support, { method: "POST" }));
    const enter = await app().request("http://x/api/v1/support/enter", {
      method: "POST",
      headers: { host: "app.demo.localhost", "content-type": "application/json" },
      body: JSON.stringify({ ticket: url.split("#")[1] }),
    });
    const { token } = await json<SupportEntered>(enter);
    const hash = createHash("sha256").update(token).digest("hex");
    const lastUse = (minutesAgo: number) =>
      t.owner.db.execute(sql`update platform.support_sessions set last_seen_at = now() - make_interval(mins => ${minutesAgo}) where token_hash = ${hash}`);
    const seen = async () =>
      (await t.owner.db.execute<{ ago: number }>(sql`select extract(epoch from now() - last_seen_at)::int as ago from platform.support_sessions where token_hash = ${hash}`))[0]!.ago;

    // Read-only support can say it is still there; it changes nothing.
    expect((await agency("/me/still-here", token, "POST")).status).toBe(204);
    // Used 14 minutes ago: still in, and the use counts now.
    await lastUse(14);
    expect((await agency("/me", token)).status).toBe(200);
    expect(await seen()).toBeLessThan(5);
    // 16 minutes without use: ended, and every screen asking says why.
    await lastUse(16);
    const idle = await agency("/me", token);
    expect(idle.status).toBe(401);
    expect(await code(idle)).toBe("SIGNED_OUT_IDLE");
    expect(await code(await agency("/clients", token))).toBe("SIGNED_OUT_IDLE");
    expect(await code(await agency("/me/still-here", token, "POST"))).toBe("SIGNED_OUT_IDLE");
    // An ended session is never used again, and leaving it is recorded.
    expect(await seen()).toBeGreaterThan(15 * 60);
    expect((await agency("/support/leave", token, "POST")).status).toBe(200);
    expect(await code(await agency("/me", token))).toBe("AUTH_REQUIRED");
    const events = await withTenant(t.app.db, { tenantId: demoId }, (tx) =>
      tx.execute<{ event: string; idle: boolean | null }>(sql`select detail->>'event' as event, (detail->>'idle')::boolean as idle from app.audit_events where action = 'break_glass' and detail->>'request' = ${grant.id} order by at`),
    );
    // D-166: once, as idle; leaving after that is not a second one.
    expect(events.map((e) => [e.event, e.idle])).toEqual([["opened", null], ["left", true]]);
    expect((await call(`/platform/requests/${grant.id}/end`, ops.support, { method: "POST" })).status).toBe(200);
  });

  it("TEN-10 TEN-06 the operator who asked withdraws a waiting request; nobody else can, and it is logged", async () => {
    const ask = { tenantId: demoId, kind: "break_glass", reason: "Asked for read and change by mistake", access: "write", hours: 1 };
    expect((await call("/platform/requests", ops.support, { method: "POST", body: ask })).status).toBe(201);
    const waiting = (await json<BreakGlassPage>(await call("/platform/break-glass", ops.support))).open.find((x) => x.state === "waiting" && x.tenant.id === demoId)!;
    // Not even a platform admin takes back someone else's request, through the API or in the database.
    expect(await message(await call(`/platform/requests/${waiting.id}/withdraw`, ops.admin, { method: "POST" }))).toMatch(/Only the operator who asked/);
    await expect(t.owner.db.execute(sql`update platform.operator_requests set decision = 'withdrawn', decided_at = now() where id = ${waiting.id}`)).rejects.toThrow();
    expect((await call(`/platform/requests/${waiting.id}/withdraw`, ops.support, { method: "POST" })).status).toBe(200);

    const page = await json<BreakGlassPage>(await call("/platform/break-glass", ops.support));
    expect(page.open.find((x) => x.id === waiting.id)).toBeUndefined();
    expect(page.recent.find((x) => x.id === waiting.id)).toMatchObject({ state: "withdrawn", decidedBy: null, decidedAt: expect.any(String) });
    // Final: nobody approves it, and it is not withdrawn twice.
    expect(await message(await call(`/platform/requests/${waiting.id}/approve`, ops.admin, { method: "POST" }))).toMatch(/withdrew/);
    expect((await call(`/platform/requests/${waiting.id}/withdraw`, ops.support, { method: "POST" })).status).toBe(400);
    const logged = await t.owner.db.execute<{ action: string; operator_id: string }>(
      sql`select action, operator_id from platform.operator_events where detail->>'requestId' = ${waiting.id} order by at`,
    );
    expect(logged.map((e) => [e.action, e.operator_id])).toEqual([["request_made", ops.support], ["request_withdrawn", ops.support]]);
  });

  it("TEN-10 TEN-06 a request nobody answers within 24 hours expires by itself, suspend and resume too, and is logged once", async () => {
    // Asked 25 and 30 hours ago and never answered.
    const [old] = await t.owner.db.execute<{ id: string }>(sql`
      insert into platform.operator_requests (tenant_id, kind, reason, access, hours, requested_by, requested_at)
      values (${demoId}, 'break_glass', 'Plan PDF does not open for one client', 'write', 1, ${ops.support}, now() - interval '25 hours') returning id`);
    const [suspend] = await t.owner.db.execute<{ id: string }>(sql`
      insert into platform.operator_requests (tenant_id, kind, reason, requested_by, requested_at)
      values (${demoId}, 'suspend', 'Contract paused by the agency', ${ops.admin}, now() - interval '30 hours') returning id`);

    const page = await json<BreakGlassPage>(await call("/platform/break-glass", ops.admin));
    expect(page.open.map((x) => x.id)).not.toContain(old!.id);
    expect(page.open.map((x) => x.id)).not.toContain(suspend!.id);
    const expired = page.recent.find((x) => x.id === old!.id)!;
    expect(expired).toMatchObject({ state: "expired", decidedBy: null });
    expect(new Date(expired.decidedAt!).getTime() - new Date(expired.requestedAt).getTime()).toBe(24 * 3_600_000);
    const detail = await json<TenantDetail>(await call(`/platform/tenants/${demoId}`, ops.admin));
    expect(detail.requests.find((x) => x.id === suspend!.id)?.state).toBe("expired");

    // Too late to answer it; read again, it is logged once, in the asker's name.
    expect(await message(await call(`/platform/requests/${old!.id}/approve`, ops.admin, { method: "POST" }))).toMatch(/ran out/);
    await call("/platform/break-glass", ops.support);
    const logged = await t.owner.db.execute<{ id: string; operator_id: string }>(
      sql`select detail->>'requestId' as id, operator_id from platform.operator_events where action = 'request_expired' order by at`,
    );
    expect(logged.map((e) => `${e.id} ${e.operator_id}`).sort()).toEqual([`${old!.id} ${ops.support}`, `${suspend!.id} ${ops.admin}`].sort());

    // The agency's waiting place is free again. A fresh request does not expire early, even in the database.
    const ask = { tenantId: demoId, kind: "break_glass", reason: "Plan PDF does not open for one client", access: "read", hours: 1 };
    expect((await call("/platform/requests", ops.support, { method: "POST", body: ask })).status).toBe(201);
    const fresh = (await json<BreakGlassPage>(await call("/platform/break-glass", ops.support))).open.find((x) => x.state === "waiting" && x.tenant.id === demoId)!;
    await expect(t.owner.db.execute(sql`update platform.operator_requests set decision = 'expired', decided_at = now() where id = ${fresh.id}`)).rejects.toThrow();
    expect((await call(`/platform/requests/${fresh.id}/withdraw`, ops.support, { method: "POST" })).status).toBe(200);
  });

  it("TEN-11 counts use per agency for a month, with totals", async () => {
    const usage = await json<UsagePage>(await call("/platform/usage", ops.support));
    expect(usage.months).toHaveLength(12);
    expect(usage.month).toBe(usage.months[0]);
    const demo = usage.items.find((x) => x.tenant.slug === "demo")!;
    expect(demo).toMatchObject({ visits: expect.any(Number), notesSigned: expect.any(Number), fileBytes: expect.any(Number), routeLookups: expect.any(Number), textsSent: expect.any(Number) });
    expect(usage.totals.visits).toBe(usage.items.reduce((n, x) => n + x.visits, 0));
    // Active staff counts sign-ins the audit log keeps, so a person whose session has ended still counts (#073).
    // Olga was added straight to the table and has never signed in; one recorded sign-in adds her.
    const before = demo.activeStaff;
    await withTenant(t.app.db, { tenantId: demoId }, (tx) =>
      tx.execute(sql`insert into app.audit_events (actor_type, actor_id, action, entity)
        select 'staff', id, 'sign_in', 'session' from app.staff where email = 'olga@demo.example.test'`),
    );
    const after = (await json<UsagePage>(await call("/platform/usage", ops.support))).items.find((x) => x.tenant.slug === "demo")!;
    expect(after.activeStaff).toBe(before + 1);
    // A suspended agency is still counted; a month not offered falls back to this one.
    expect(usage.items.map((x) => x.tenant.slug)).toContain("riverbend");
    expect((await json<UsagePage>(await call("/platform/usage?month=1999-01", ops.support))).month).toBe(usage.months[0]);
  });

  it("TEN-11 shows stored files now for this month, the month-end record for a past month, and Not recorded without one", async () => {
    const page = async (m: string) => json<UsagePage>(await call(`/platform/usage?month=${m}`, ops.support));
    const [now, last, before] = (await json<UsagePage>(await call("/platform/usage", ops.support))).months as [string, string, string];
    // Demo was set up long before these months; Riverbend was added today.
    await t.owner.db.execute(sql`update platform.tenants set created_at = now() - interval '2 years' where id = ${demoId}`);
    await withTenant(t.app.db, { tenantId: demoId }, (tx) =>
      tx.execute(sql`insert into app.storage_snapshots (month, bytes) values (${`${last}-01`}::date, 123456), (${`${now}-01`}::date, 999)`),
    );
    const live = await withTenant(t.app.db, { tenantId: demoId }, (tx) => storedBytes(tx));
    const demo = (p: UsagePage) => p.items.find((x) => x.tenant.slug === "demo")!;

    const current = await page(now);
    expect(current.filesToday).toBe(true);
    expect(demo(current).fileBytes).toBe(live);

    const past = await page(last);
    expect(past.filesToday).toBe(false);
    expect(demo(past).fileBytes).toBe(123456);
    // An agency added after the month had nothing stored in it.
    expect(past.items.find((x) => x.tenant.slug === "riverbend")!.fileBytes).toBe(0);
    expect(past.totals.fileBytes).toBe(past.items.reduce((n, x) => n + x.fileBytes!, 0));

    const unrecorded = await page(before);
    expect(demo(unrecorded).fileBytes).toBeNull();
    expect(unrecorded.totals.fileBytes).toBeNull();
    // The other counts are still counted.
    expect(unrecorded.totals.visits).toBe(unrecorded.items.reduce((n, x) => n + x.visits, 0));
  });

  it("TEN-06 TEN-11 downloads a month's usage as CSV for a platform admin only, counts only, and logs each download", async () => {
    const usage = await json<UsagePage>(await call("/platform/usage", ops.support));
    const last = usage.months[1]!;
    const logged = async () =>
      t.owner.db.execute<{ operator_id: string; month: string; tenant_id: string | null }>(sql`
        select operator_id, detail->>'month' as month, tenant_id from platform.operator_events where action = 'usage_downloaded' order by at`);

    const refused = await call(`/platform/usage/export?month=${last}`, ops.support);
    expect(refused.status).toBe(403);
    expect(await logged()).toEqual([]);

    const res = await call(`/platform/usage/export?month=${last}`, ops.admin);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/csv");
    expect(res.headers.get("content-disposition")).toContain(`usage-${last}.csv`);
    expect(res.headers.get("cache-control")).toContain("no-store");
    const lines = (await res.text()).replace(/^\uFEFF/, "").trimEnd().split("\r\n");
    expect(lines[0]).toBe('"Tenant","Active staff","Visits","Notes submitted","Files at month end (bytes)","Route lookups","Texts sent"');
    const page = await json<UsagePage>(await call(`/platform/usage?month=${last}`, ops.support));
    expect(lines).toHaveLength(page.items.length + 2);
    const demo = page.items.find((x) => x.tenant.slug === "demo")!;
    expect(lines).toContain(`"${demo.tenant.name}","${demo.activeStaff}","${demo.visits}","${demo.notesSigned}","123456","${demo.routeLookups}","${demo.textsSent}"`);
    expect(lines.at(-1)).toMatch(/^"All tenants",/);
    const clientNames = await withTenant(t.app.db, { tenantId: demoId }, (tx) => tx.execute<{ last_name: string }>(sql`select last_name from app.clients`));
    for (const c of clientNames) expect(lines.join("\n")).not.toContain(c.last_name);

    // A month with no record leaves the bytes empty; the month under way says it is today's size.
    const before = (await (await call(`/platform/usage/export?month=${usage.months[2]}`, ops.admin)).text()).split("\r\n");
    expect(before.find((l) => l.startsWith(`"${demo.tenant.name}"`))).toContain(',"",');
    const today = await (await call("/platform/usage/export", ops.admin)).text();
    expect(today).toContain('"Files stored today (bytes)"');

    expect(await logged()).toEqual([
      { operator_id: ops.admin, month: last, tenant_id: null },
      { operator_id: ops.admin, month: usage.months[2], tenant_id: null },
      { operator_id: ops.admin, month: usage.months[0], tenant_id: null },
    ]);
  });

  it("TEN-11 shows the worker's last pass and the last backup restore test, and logs a test in the operator's name", async () => {
    const health = async () => json<PlatformHealth>(await call("/platform/health", ops.support));
    // No pass and no test yet: both warn.
    expect(await health()).toEqual({ workerFinishedAt: null, workerLate: true, lastRestoreTest: null, restoreTestDue: true });

    await t.app.db.execute(sql`select platform.record_job_run('worker')`);
    const ran = await health();
    expect(ran.workerLate).toBe(false);
    expect(Date.now() - Date.parse(ran.workerFinishedAt!)).toBeLessThan(60_000);

    const log = (body: object) => call("/platform/restore-tests", ops.support, { method: "POST", body });
    const today = new Date().toISOString().slice(0, 10);
    expect(await message(await log({ testedOn: today, passed: true, note: "short" }))).toMatch(/at least 10/);
    expect(await message(await log({ testedOn: "2099-01-01", passed: true, note: "Restored last night's dump to a scratch server" }))).toMatch(/future/);
    expect(await message(await log({ testedOn: "2020-01-01", passed: true, note: "Restored last night's dump to a scratch server" }))).toMatch(/within 30 days/);
    expect(await message(await log({ testedOn: today, note: "Restored last night's dump to a scratch server" }))).toMatch(/worked/);

    expect((await log({ testedOn: today, passed: false, note: "Restore stopped: the storage copy was missing" })).status).toBe(201);
    expect((await health()).restoreTestDue).toBe(true);
    expect((await log({ testedOn: today, passed: true, note: "Restored last night's dump to a scratch server; row counts matched" })).status).toBe(201);
    const now = await health();
    expect(now.restoreTestDue).toBe(false);
    expect(now.lastRestoreTest).toMatchObject({ testedOn: today, passed: true, by: expect.any(String) });
    // Without an operator, the tables stay shut.
    expect((await call("/platform/health", null)).status).toBe(401);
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
    // The button opens the console's Walkthroughs page, on the console's own address.
    expect(mail[0]!.text).toContain(`Open Walkthroughs:\nhttps://${CONSOLE}/walkthroughs`);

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

  it("MKT-07 keeps and emails a request once when the form sends it twice", async () => {
    const a = createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true, consoleHost: CONSOLE, email, walkthroughEmail: "hello@ops.example.test" });
    const twice = { ...good, name: "Tomas Twice", key: randomUUID() };
    const before = email.sent.length;
    // A retry after the answer was lost, then two at the same moment (a double click).
    expect((await ask(a, twice)).status).toBe(201);
    expect((await ask(a, twice)).status).toBe(201);
    const same = { ...twice, name: "Sara Same", key: randomUUID() };
    expect((await Promise.all([ask(a, same), ask(a, same)])).map((r) => r.status)).toEqual([201, 201]);
    expect(email.sent.slice(before).map((m) => m.subject)).toHaveLength(2);
    const names = (await json<WalkthroughList>(await call("/platform/walkthroughs", ops.admin))).items.map((x) => x.name);
    expect(names.filter((n) => n === "Tomas Twice")).toHaveLength(1);
    expect(names.filter((n) => n === "Sara Same")).toHaveLength(1);
    expect(await message(await ask(a, { ...good, key: "not-a-key" }))).toMatch(/Send the form again/);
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
