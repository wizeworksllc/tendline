// TEN-02, TEN-06: an agency's own web addresses, added by its Owner on
// Settings: Domains and by an operator in the console, connected only once DNS
// proves the agency holds them. Synthetic agencies, addresses under
// example.org/.test, and a made-up DNS: nothing here looks anything up.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import { memoryEmail } from "@tendline/adapter-email";
import type { DomainSetupRow, DomainsPage, TenantDetail } from "@tendline/contracts";
import { createApp } from "../src/app.ts";
import { createEdgeApp } from "../src/edge.ts";
import type { DnsLookup } from "../src/domains.ts";

const CONSOLE = "console.dev.tendline.app";
const EDGE = "edge.dev.tendline.app";
const EDGE_IP = "203.0.113.10";

/** The made-up DNS: name to records. */
const zone = { txt: new Map<string, string[]>(), cname: new Map<string, string[]>(), a: new Map<string, string[]>() };
const dns: DnsLookup = {
  txt: async (n) => zone.txt.get(n) ?? [],
  cname: async (n) => zone.cname.get(n) ?? [],
  a: async (n) => zone.a.get(n) ?? [],
};

let t: TestDatabase;
const email = memoryEmail();
const ids = { demo: "", tk: "", owner: "", ops: "", billing: "", consultant: "", operator: "" };

const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true, consoleHost: CONSOLE, edgeHost: EDGE, dns, email });
/** A staff request on an agency's staff app address, as the staff member named (else every role: the Owner). */
const staffCall = (agency: "demo" | "tk", path: string, init: { method?: string; body?: unknown; as?: string } = {}) =>
  app().request(`http://x/api/v1${path}`, {
    method: init.method ?? "GET",
    headers: { host: `app.${agency}.localhost`, "content-type": "application/json", ...(init.as ? { "x-tendline-dev-staff": init.as } : {}) },
    ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
  });
const consoleCall = (path: string, init: { method?: string; body?: unknown } = {}) =>
  app().request(`http://x/api/v1${path}`, {
    method: init.method ?? "GET",
    headers: { host: CONSOLE, "content-type": "application/json", "x-tendline-dev-operator": ids.operator },
    ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
  });
const message = async (res: Response) => ((await res.json()) as { error: { message: string } }).error.message;
const add = (agency: "demo" | "tk", host: string, kind = "app", as?: string) =>
  staffCall(agency, "/settings/domains", { method: "POST", body: { host, kind }, ...(as ? { as } : {}) });
const check = async (agency: "demo" | "tk", id: string, manual = true) =>
  (await (await staffCall(agency, `/settings/domains/${id}/check`, { method: "POST", body: { manual } })).json()) as DomainSetupRow;
const listOf = async (agency: "demo" | "tk") => ((await (await staffCall(agency, "/settings/domains")).json()) as DomainsPage).domains;
/** Points a host at the edge and adds its TXT record, as the agency would where it bought the address. */
const pointAndProve = (row: DomainSetupRow) => {
  for (const r of row.records) (r.type === "TXT" ? zone.txt : r.type === "CNAME" ? zone.cname : zone.a).set(r.fqdn, [r.value]);
};
const auditRows = (tenantId: string, domainId: string) =>
  withTenant(t.app.db, { tenantId }, (tx) =>
    tx.execute<{ action: string; detail: { event?: string; host?: string; state?: string } }>(
      sql`select action, detail from app.audit_events where entity = 'agency_domain' and entity_id = ${domainId}::uuid order by at, id`,
    ),
  );

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({
    ownerUrl: t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner"),
    tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)),
    withLocalDomains: true,
  });
  ids.demo = (await resolveTenant(t.app.db, "app.demo.localhost"))!.tenantId;
  ids.tk = (await resolveTenant(t.app.db, "app.tk.localhost"))!.tenantId;
  const staffAs = async (name: string, mail: string, role: string) =>
    (
      await withTenant(t.app.db, { tenantId: ids.demo }, (tx) =>
        tx.execute<{ id: string }>(sql`insert into app.staff (name, email, roles, title) values (${name}, ${mail}, ${`{${role}}`}::text[], ${role}) returning id`),
      )
    )[0]!.id;
  ids.owner = await staffAs("Oriana Velarde", "oriana@demo.example.test", "owner");
  ids.ops = await staffAs("Teodoro Baca", "teo@demo.example.test", "operations");
  ids.billing = await staffAs("Wren Okafor", "wren@demo.example.test", "billing");
  ids.consultant = await staffAs("Itzel Ramos", "itzel@demo.example.test", "consultant");
  ids.operator = (await t.owner.db.execute<{ id: string }>(sql`insert into platform.operators (name, email, roles) values ('Ada Admin', 'ada@ops.example.test', '{platform_admin}') returning id`))[0]!.id;
  zone.a.set(EDGE, [EDGE_IP]);
});
afterAll(async () => {
  await t?.drop();
});
beforeEach(() => {
  email.sent.length = 0;
});

describe("TEN-02 an Owner adds the agency's own address (Settings: Domains)", () => {
  it("TEN-02 gives the records to add: a CNAME to the edge and a TXT with the address's own token", async () => {
    const res = await add("demo", "https://App.Harbor-Demo.test/", "app", ids.owner);
    expect(res.status).toBe(201);
    const { id } = (await res.json()) as { id: string };
    const row = (await listOf("demo")).find((d) => d.id === id)!;
    expect(row).toMatchObject({ host: "app.harbor-demo.test", kind: "app", state: "waiting", verifiedAt: null, isPrimary: false });
    expect(row.records).toEqual([
      { type: "CNAME", purpose: "route", name: "app", fqdn: "app.harbor-demo.test", value: EDGE },
      { type: "TXT", purpose: "own", name: "_tendline.app", fqdn: "_tendline.app.harbor-demo.test", value: expect.stringMatching(/^tendline-verify=[a-z0-9]{16,}$/) },
    ]);
    // Tendline's own names need nothing added.
    expect((await listOf("demo")).find((d) => d.host === "app.demo.localhost")).toMatchObject({ state: "connected", records: [] });
  });

  it("TEN-02 a bare domain gets an A record to the edge's address", async () => {
    const { id } = (await (await add("demo", "harbor-demo.test", "website")).json()) as { id: string };
    const row = (await listOf("demo")).find((d) => d.id === id)!;
    expect(row.records[0]).toEqual({ type: "A", purpose: "route", name: "@", fqdn: "harbor-demo.test", value: EDGE_IP });
    expect(row.records[1]!.name).toBe("_tendline");
  });

  it("TEN-02 refuses Tendline's own names, a malformed address, a card page and an address the agency already has", async () => {
    expect(await message(await add("demo", "app.other.dev.tendline.app"))).toMatch(/Tendline's own/);
    expect(await message(await add("demo", "tendline.app"))).toMatch(/Tendline's own/);
    expect(await message(await add("demo", "sneaky.localhost"))).toMatch(/Tendline's own/);
    expect(await message(await add("demo", "not an address"))).toMatch(/app\.youragency\.org/);
    expect(await message(await add("demo", "cards.harbor-demo.test", "card"))).toMatch(/Choose which app/);
    expect(await message(await add("demo", "app.harbor-demo.test"))).toMatch(/already added/);
  });

  it("TEN-02 PLAT-01 only the Owner adds, checks, sends or removes; Operations and Billing read; a consultant sees nothing", async () => {
    expect((await add("demo", "x.harbor-demo.test", "app", ids.ops)).status).toBe(403);
    expect((await add("demo", "x.harbor-demo.test", "app", ids.billing)).status).toBe(403);
    const [one] = await listOf("demo");
    expect((await staffCall("demo", `/settings/domains/${one!.id}`, { method: "DELETE", as: ids.ops })).status).toBe(403);
    expect((await staffCall("demo", `/settings/domains/${one!.id}/check`, { method: "POST", body: {}, as: ids.ops })).status).toBe(403);
    expect((await staffCall("demo", `/settings/domains/${one!.id}/send`, { method: "POST", body: { email: "it@harbor-demo.test" }, as: ids.billing })).status).toBe(403);
    expect((await staffCall("demo", "/settings/domains", { as: ids.ops })).status).toBe(200);
    expect((await staffCall("demo", "/settings/domains", { as: ids.billing })).status).toBe(200);
    expect((await staffCall("demo", "/settings/domains", { as: ids.consultant })).status).toBe(403);
  });

  it("TEN-02 an agency sees and touches only its own addresses", async () => {
    const theirs = (await listOf("demo")).find((d) => d.host === "app.harbor-demo.test")!;
    expect((await listOf("tk")).some((d) => d.id === theirs.id)).toBe(false);
    expect((await staffCall("tk", `/settings/domains/${theirs.id}/check`, { method: "POST", body: {} })).status).toBe(404);
    expect((await staffCall("tk", `/settings/domains/${theirs.id}`, { method: "DELETE" })).status).toBe(404);
  });
});

describe("TEN-02 the DNS check, and nothing answers until it passes", () => {
  const edge = () => createEdgeApp({ db: t.app.db });
  const host = "portal.harbor-demo.test";
  let id = "";

  it("TEN-02 waits while the records are missing, and the address gets no route and no certificate", async () => {
    id = ((await (await add("demo", host, "portal")).json()) as { id: string }).id;
    const row = await check("demo", id);
    expect(row.state).toBe("waiting");
    expect(row.problems.map((p) => p.code).sort()).toEqual(["pointer_missing", "token_missing"]);
    expect(await resolveTenant(t.app.db, host)).toBeNull();
    expect((await edge().request(`http://x/tls-ask?domain=${host}`)).status).toBe(404);
    expect((await edge().request("http://x/route", { headers: { "x-forwarded-host": host } })).status).toBe(404);
  });

  it("TEN-02 names a record pointing elsewhere, with the value it found", async () => {
    zone.cname.set(host, ["parking.example.net"]);
    const row = await check("demo", id);
    expect(row.state).toBe("wrong");
    expect(row.problems).toContainEqual({ code: "pointer_other", found: "parking.example.net" });
  });

  it("TEN-02 pointing at Tendline alone is not enough: the TXT token proves the agency holds it", async () => {
    zone.cname.set(host, [EDGE]);
    const row = await check("demo", id);
    expect(row).toMatchObject({ state: "waiting", problems: [{ code: "token_missing", found: null }] });
    expect(await resolveTenant(t.app.db, host)).toBeNull();
  });

  it("TEN-02 connects once both records are there; then it routes and may get a certificate", async () => {
    const row = (await listOf("demo")).find((d) => d.id === id)!;
    pointAndProve(row);
    const done = await check("demo", id);
    expect(done).toMatchObject({ state: "connected", problems: [] });
    expect(done.verifiedAt).toEqual(expect.any(String));
    expect(await resolveTenant(t.app.db, host)).toMatchObject({ tenantId: ids.demo, domainKind: "portal" });
    expect((await edge().request(`http://x/tls-ask?domain=${host}`)).status).toBe(200);
  });

  it("TEN-02 logs the checks the Owner asked for and the one that connected, not every automatic one", async () => {
    const other = ((await (await add("demo", "quiet.harbor-demo.test", "website")).json()) as { id: string }).id;
    await check("demo", other, false);
    await check("demo", other, false);
    expect((await auditRows(ids.demo, other)).map((r) => [r.action, r.detail.event ?? null])).toEqual([["create", null]]);
    await check("demo", other, true);
    const rows = await auditRows(ids.demo, other);
    expect(rows.at(-1)).toMatchObject({ action: "update", detail: { event: "checked", state: "waiting", host: "quiet.harbor-demo.test" } });
    expect((await auditRows(ids.demo, id)).some((r) => r.detail.event === "checked" && r.detail.state === "connected")).toBe(true);
  });
});

describe("TEN-02 another agency's address", () => {
  const host = "app.shared-name.test";

  it("TEN-02 an address another agency holds is refused, in words that name no one", async () => {
    const msg = await message(await add("tk", "portal.harbor-demo.test", "portal"));
    expect(msg).toBe("That address can't be added here. If it is yours, contact Tendline support");
    expect(msg).not.toMatch(/Harbor|demo/i);
  });

  it("TEN-02 two agencies may both start on a name; the one whose token is in DNS gets it, the other is told it is taken", async () => {
    const tkId = ((await (await add("tk", host, "app")).json()) as { id: string }).id;
    const demoId = ((await (await add("demo", host, "app")).json()) as { id: string }).id;
    // The domain's real holder is demo: its DNS carries demo's token.
    const demoRow = (await listOf("demo")).find((d) => d.id === demoId)!;
    pointAndProve(demoRow);
    // tk's own check sees a TXT record with another token: something to fix, never connected.
    const tkFirst = await check("tk", tkId);
    expect(tkFirst.state).toBe("wrong");
    expect(tkFirst.problems.map((p) => p.code)).toContain("token_other");
    expect((await check("demo", demoId)).state).toBe("connected");
    expect(await check("tk", tkId)).toMatchObject({ state: "wrong", problems: [{ code: "taken", found: null }] });
    expect((await resolveTenant(t.app.db, host))!.tenantId).toBe(ids.demo);
  });
});

describe("TEN-02 Send to IT and Remove", () => {
  it("TEN-02 emails the records in the agency's look, logs it, and stops after 5 an hour", async () => {
    const row = (await listOf("demo")).find((d) => d.host === "app.harbor-demo.test")!;
    const send = () => staffCall("demo", `/settings/domains/${row.id}/send`, { method: "POST", body: { email: "it@harbor-demo.test" } });
    expect((await send()).status).toBe(204);
    const mail = email.sent[0]!;
    expect(mail.to).toBe("it@harbor-demo.test");
    expect(mail.text).toContain(row.records[1]!.value);
    expect(mail.text).toContain(EDGE);
    expect(await message(await staffCall("demo", `/settings/domains/${row.id}/send`, { method: "POST", body: { email: "not-an-email" } }))).toMatch(/email address/);
    for (let i = 0; i < 4; i++) expect((await send()).status).toBe(204);
    expect((await send()).status).toBe(429);
    expect((await auditRows(ids.demo, row.id)).filter((r) => r.action === "share")).toHaveLength(5);
  });

  it("TEN-02 removes an address and logs it; an address Tendline made stays", async () => {
    const row = (await listOf("demo")).find((d) => d.host === "harbor-demo.test")!;
    expect((await staffCall("demo", `/settings/domains/${row.id}`, { method: "DELETE" })).status).toBe(200);
    expect((await listOf("demo")).some((d) => d.id === row.id)).toBe(false);
    expect((await auditRows(ids.demo, row.id)).at(-1)).toMatchObject({ action: "update", detail: { event: "removed" } });

    await t.owner.db.execute(sql`update platform.tenants set status = 'active' where id = ${ids.tk}`);
    const tkApp = (await listOf("tk")).find((d) => d.host === "app.tk.localhost")!;
    expect(tkApp.byTendline).toBe(true);
    const refused = await staffCall("tk", `/settings/domains/${tkApp.id}`, { method: "DELETE" });
    expect(refused.status).toBe(403);
    expect(await message(refused)).toMatch(/Tendline looks after this address/);
    expect((await listOf("tk")).some((d) => d.id === tkApp.id)).toBe(true);
  });
});

describe("TEN-06 the console uses the same check", () => {
  it("TEN-06 TEN-02 an operator adds an address, gets its records, and it connects through the same DNS proof", async () => {
    const host = "field.harbor-demo.test";
    const res = await consoleCall(`/platform/tenants/${ids.demo}/domains`, { method: "POST", body: { host, kind: "field" } });
    expect(res.status).toBe(201);
    const { addedDomainId, domains } = (await res.json()) as TenantDetail & { addedDomainId: string };
    const row = domains.find((d) => d.id === addedDomainId)!;
    expect(row).toMatchObject({ host, state: "waiting" });
    expect(row.records.map((r) => r.type)).toEqual(["CNAME", "TXT"]);
    // Making it main before it works would send links nowhere.
    expect(await message(await consoleCall(`/platform/domains/${row.id}/primary`, { method: "POST" }))).toMatch(/Connect the address/);
    const waiting = (await (await consoleCall(`/platform/domains/${row.id}/check`, { method: "POST", body: { manual: true } })).json()) as DomainSetupRow;
    expect(waiting.state).toBe("waiting");
    pointAndProve(row);
    const done = (await (await consoleCall(`/platform/domains/${row.id}/check`, { method: "POST", body: { manual: true } })).json()) as DomainSetupRow;
    expect(done.state).toBe("connected");
    const log = await t.owner.db.execute<{ action: string }>(sql`select action from platform.operator_events where detail->>'host' = ${host} order by at, id`);
    // One check that connects writes two rows in the same moment: compare them unordered.
    expect(log.map((r) => r.action).sort()).toEqual(["domain_added", "domain_checked", "domain_checked", "domain_verified"]);
  });

  it("TEN-06 TEN-02 an operator can't give an agency an address another agency holds", async () => {
    expect(await message(await consoleCall(`/platform/tenants/${ids.tk}/domains`, { method: "POST", body: { host: "portal.harbor-demo.test", kind: "portal" } }))).toMatch(/already uses/);
  });

  it("TEN-08 a switch for something not built stays off", async () => {
    expect(await message(await consoleCall(`/platform/tenants/${ids.demo}`, { method: "PATCH", body: { flags: { nfc_cards: true } } }))).toMatch(/not built/);
    expect((await consoleCall(`/platform/tenants/${ids.demo}`, { method: "PATCH", body: { flags: { nfc_cards: false } } })).status).toBe(200);
  });
});
