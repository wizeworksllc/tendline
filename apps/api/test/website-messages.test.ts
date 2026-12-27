import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import type { NavCounts, WebsiteMessageList } from "@tendline/contracts";
import { memoryEmail } from "@tendline/adapter-email";
import { createApp } from "../src/app.ts";

let t: TestDatabase;
const email = memoryEmail();
const sent = email.sent;
const staffHost = "app.demo.localhost";
const siteHost = "demo.localhost";
let address = "203.0.113.1";
// One public app, so its count of sends per address lasts across tests.
let site: ReturnType<typeof createApp>;
const app = (trust = false) => createApp({ db: t.app.db, trustForwardedHost: trust, devNoAuth: true, email });
const call = (path: string, host: string, init?: RequestInit) =>
  app().request(`http://x/api/v1${path}`, { ...init, headers: { host, "content-type": "application/json", ...init?.headers } });
const message = async (res: Response) => ((await res.json()) as { error: { message: string } }).error.message;
// The site calls from its server, passing the visitor address on.
const send = (body: unknown) =>
  site.request("http://x/api/v1/public/messages", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "x-forwarded-host": siteHost, "x-forwarded-for": address, "content-type": "application/json" },
  });
const list = async (view = "open", host = staffHost) => (await (await call(`/website-messages?view=${view}`, host)).json()) as WebsiteMessageList;

const hello = { name: "Sam Rivera", email: "Sam@Example.test", topic: "private_pay", body: "Do you offer parent training on Saturdays?", lang: "es" };

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({
    ownerUrl: t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner"),
    tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)),
    withLocalDomains: true,
  });
  site = app(true);
  await call("/settings/general", staffHost, { method: "PATCH", body: JSON.stringify({ referralEmail: "intake@demo.example.test" }) });
});
afterAll(async () => {
  await t?.drop();
});

describe("website messages (WEB-16)", () => {
  it("WEB-16 keeps a message from the contact page, and the email names neither the sender nor the words", async () => {
    const key = randomUUID();
    expect((await send({ ...hello, key })).status).toBe(201);
    // A second click on the same form keeps one message and sends one email.
    expect((await send({ ...hello, key })).status).toBe(201);
    const open = await list();
    expect(open.counts).toEqual({ open: 1, done: 0, all: 1 });
    expect(open.items[0]).toMatchObject({ name: "Sam Rivera", email: "sam@example.test", phone: null, topic: "private_pay", lang: "es", doneAt: null });
    expect(sent).toHaveLength(1);
    expect(sent[0]!.to).toBe("intake@demo.example.test");
    const mail = JSON.stringify(sent[0]);
    expect(mail).not.toContain("Sam");
    expect(mail).not.toContain("Saturdays");
    expect(mail).toContain("/messages");
  });

  it("WEB-16 needs a name, a way to answer and a message; a robot is answered and nothing is kept", async () => {
    address = "203.0.113.2";
    expect(await message(await send({ ...hello, name: " " }))).toBe("Enter your name");
    expect(await message(await send({ ...hello, email: "", phone: "" }))).toBe("Enter an email address or a phone number, so we can answer");
    expect(await message(await send({ ...hello, email: "sam" }))).toBe("Enter an email address, such as name@example.com");
    expect(await message(await send({ ...hello, topic: "billing" }))).toMatch(/^Choose what it is about/);
    expect(await message(await send({ ...hello, body: "x".repeat(2001) }))).toBe("Shorten your message to 2000 characters");
    expect((await send({ ...hello, website: "http://spam.example" })).status).toBe(201);
    expect((await list()).counts.open).toBe(1);
  });

  it("WEB-16 limits how often one address can send", async () => {
    address = "203.0.113.3";
    for (let i = 0; i < 10; i++) expect((await send({ ...hello, email: null, phone: "(559) 555-0101" })).status).toBe(201);
    expect((await send(hello)).status).toBe(429);
  });

  it("WEB-16 marks a message done and back, deletes one, counts the waiting ones, and keeps them in their agency", async () => {
    const [first] = (await list()).items;
    expect(((await (await call("/me/nav-counts", staffHost)).json()) as NavCounts).messages).toBe(11);

    expect((await call(`/website-messages/${first!.id}`, staffHost, { method: "PATCH", body: JSON.stringify({ done: true }) })).status).toBe(204);
    const done = await list("done");
    expect(done.counts).toEqual({ open: 10, done: 1, all: 11 });
    expect(done.items[0]!.doneAt).not.toBeNull();

    expect((await call(`/website-messages/${first!.id}`, staffHost, { method: "PATCH", body: JSON.stringify({ done: false }) })).status).toBe(204);
    expect((await list()).counts).toEqual({ open: 11, done: 0, all: 11 });

    expect((await call(`/website-messages/${first!.id}`, staffHost, { method: "DELETE" })).status).toBe(204);
    expect((await call(`/website-messages/${first!.id}`, staffHost, { method: "DELETE" })).status).toBe(404);
    expect((await list()).counts.open).toBe(10);

    // Another agency sees none of them.
    expect((await list("open", "app.tk.localhost")).items).toEqual([]);

    // The log keeps which message and what happened, never the words.
    const tenantId = (await resolveTenant(t.app.db, staffHost))!.tenantId;
    const rows = await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute<{ action: string; detail: Record<string, unknown> }>(sql`select action, detail from app.audit_events where entity = 'website_message' and action <> 'view' order by at`),
    );
    expect(rows.map((r) => r.detail).slice(-3)).toEqual([{ done: true }, { done: false }, { removed: true }]);
    expect(JSON.stringify(rows)).not.toContain("Saturdays");
  });

  it("WEB-16 D-160 sorts, filters by topic, finds words sent in the body, opens one, and lists what waited 3 days", async () => {
    const tenantId = (await resolveTenant(t.app.db, staffHost))!.tenantId;
    await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute(sql`insert into app.website_messages (name, phone, topic, body, lang, received_at, done_at) values
        ('Zoe Late', '(559) 555-0190', 'careers', 'Any openings?', 'en', now() - interval '4 days 2 hours', null),
        ('Abe Exact', '(559) 555-0191', 'careers', 'Weekend shifts?', 'en', now() - interval '3 days 1 minute', null),
        ('Ann Almost', '(559) 555-0192', 'careers', 'A question', 'en', now() - interval '2 days 23 hours', null),
        ('Old Done', '(559) 555-0193', 'careers', 'Thank you', 'en', now() - interval '9 days', now())`),
    );
    const get = async (query: string) => (await (await call(`/website-messages?${query}`, staffHost)).json()) as WebsiteMessageList;
    const names = (l: WebsiteMessageList) => l.items.map((m) => m.name);
    // Waiting starts with the longest wait; All with the newest. Done ones never count as late.
    expect(names(await get("topic=careers"))).toEqual(["Zoe Late", "Abe Exact", "Ann Almost"]);
    expect(names(await get("topic=careers&view=all"))).toEqual(["Ann Almost", "Abe Exact", "Zoe Late", "Old Done"]);
    expect(names(await get("topic=careers&sort=-name"))).toEqual(["Zoe Late", "Ann Almost", "Abe Exact"]);
    const page = await get("topic=private_pay");
    expect([page.items.length, page.total, page.late.map((m) => [m.name, m.waitedDays])]).toEqual([10, 10, [["Zoe Late", 4], ["Abe Exact", 3]]]);

    const find = async (body: object) => (await (await call("/website-messages/search", staffHost, { method: "POST", body: JSON.stringify(body) })).json()) as WebsiteMessageList;
    expect(names(await find({ q: "WEEKEND abe" }))).toEqual(["Abe Exact"]);
    expect(names(await find({ q: "old", view: "all" }))).toEqual(["Old Done"]);
    // A percent sign is a character, not a wildcard.
    expect((await find({ q: "%", view: "all" })).total).toBe(0);

    const one = page.late[0]!.id;
    const got = await call(`/website-messages/${one}`, staffHost);
    expect(await got.json()).toMatchObject({ name: "Zoe Late", body: "Any openings?", waitedDays: 4, doneAt: null });
    expect((await call(`/website-messages/${one}`, "app.tk.localhost")).status).toBe(404);
    expect((await call("/website-messages/not-an-id", staffHost)).status).toBe(404);
  });

  it("WEB-16 a visitor's words cannot be changed afterwards", async () => {
    const tenantId = (await resolveTenant(t.app.db, staffHost))!.tenantId;
    await expect(withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`update app.website_messages set body = 'changed'`))).rejects.toMatchObject({ cause: { message: "a website message cannot be changed" } });
  });
});
