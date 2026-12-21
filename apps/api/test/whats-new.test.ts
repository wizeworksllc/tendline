// REL-06, REL-17, REL-18: What's new for staff and consultants, and the
// console's Releases. Made-up agencies, operators and notes only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import { memoryEmail } from "@tendline/adapter-email";
import type { NavCounts, OperatorEventPage, PlatformReleases, WhatsNew } from "@tendline/contracts";
import { parseNote, type Releases } from "@tendline/releases";
import { createApp } from "../src/app.ts";

let t: TestDatabase;
const HOST = "app.demo.localhost";
const CONSOLE = "console.localhost";
const email = memoryEmail();
const ids = { billing: "", consultant: "", admin: "", support: "", demo: "", tk: "" };

const words = (title: string) => ({ en: { title, text: `${title}, in one line.` }, es: { title: `${title} (es)`, text: `${title}, en una línea.` } });
const releases: Releases = {
  next: [parseNote("waiting", { kind: "fixed", apps: { staff: {} }, requirements: ["PLAT-08"], ...words("Waiting") })],
  released: [
    {
      version: "9.1.0",
      date: "2099-02-02",
      notes: [
        parseNote("customers", { kind: "new", apps: { staff: { roles: ["billing"], place: "customers" } }, requirements: ["BILL-07"], pull: 7, ...words("Customers") }),
        parseNote("time-off", { kind: "changed", apps: { staff: { place: "timeOff" }, field: { place: "timeOff" } }, requirements: ["PTO-05"], pull: 8, ...words("Time off") }),
        parseNote("inside", { kind: "internal", requirements: ["REL-17"], pull: 9, en: { title: "Only for us" } }),
      ],
    },
    { version: "9.0.0", date: "2099-01-01", notes: [parseNote("tasks", { kind: "new", apps: { field: { place: "tasks" } }, requirements: ["TASK-02"], pull: 6, ...words("Tasks") })] },
    { version: "8.0.0", date: "2000-01-01", notes: [parseNote("old", { kind: "new", apps: { staff: {}, field: {} }, requirements: ["TASK-01"], pull: 5, ...words("Old") })] },
  ],
};

const app = (mail = email) => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true, consoleHost: CONSOLE, email: mail, releases, environment: "dev" });
const staff = (path: string, id: string | null, body?: unknown) =>
  app().request(`http://x/api/v1${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { host: HOST, "content-type": "application/json", ...(id ? { "x-tendline-dev-staff": id } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
const operator = (path: string, id: string, body?: unknown, mail = email) =>
  app(mail).request(`http://x/api/v1/platform${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { host: CONSOLE, "content-type": "application/json", "x-tendline-dev-operator": id },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
const json = async <T>(res: Response | Promise<Response>) => (await (await res).json()) as T;
const waiting = async (id: string, app: string) => (await json<NavCounts>(staff(`/me/nav-counts?app=${app}`, id))).whatsNew;

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({
    ownerUrl: t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner"),
    tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)),
    withLocalDomains: true,
  });
  ids.demo = (await resolveTenant(t.app.db, HOST))!.tenantId;
  ids.tk = (await resolveTenant(t.app.db, "app.tk.localhost"))!.tenantId;
  const person = async (name: string, role: string) =>
    (
      await withTenant(t.app.db, { tenantId: ids.demo }, (tx) =>
        tx.execute<{ id: string }>(sql`insert into app.staff (name, email, roles, title)
          values (${name}, ${`${name.toLowerCase()}@demo.example.test`}, ${`{${role}}`}::text[], ${role}) returning id`),
      )
    )[0]!.id;
  ids.billing = await person("Bea", "billing");
  ids.consultant = await person("Cam", "consultant");
  const op = async (name: string, mail: string, roles: string) =>
    (await t.owner.db.execute<{ id: string }>(sql`insert into platform.operators (name, email, roles) values (${name}, ${mail}, ${roles}::text[]) returning id`))[0]!.id;
  ids.admin = await op("Ines Admin", "ines@ops.example.test", "{platform_admin}");
  ids.support = await op("Lupe Support", "lupe@ops.example.test", "{platform_support}");
});
afterAll(async () => {
  await t?.drop();
});

describe("REL-18 What's new", () => {
  it("REL-18 shows each person the changes to their own app and role, and which releases they have not read", async () => {
    const office = await json<WhatsNew>(staff("/me/whats-new?app=staff", ids.billing));
    expect(office.releases.map((r) => [r.version, r.unread, r.items.map((i) => i.id)])).toEqual([
      ["9.1.0", true, ["customers", "time-off"]],
      ["9.0.0", false, ["tasks"]],
      // From before they were added.
      ["8.0.0", false, ["old"]],
    ]);
    expect(office.releases[0]!.items[0]!.place).toEqual({ id: "customers", href: "/billing/private-pay/customers" });
    const field = await json<WhatsNew>(staff("/me/whats-new?app=field", ids.consultant));
    expect(field.releases.map((r) => [r.version, r.unread, r.items.map((i) => i.id)])).toEqual([
      ["9.1.0", true, ["time-off"]],
      ["9.0.0", true, ["tasks"]],
      ["8.0.0", false, ["old"]],
    ]);
  });

  it("REL-18 never sends a change that is not released, or one only operators see", async () => {
    const text = JSON.stringify(await json<WhatsNew>(staff("/me/whats-new?app=staff", ids.billing)));
    expect(text).not.toContain("Waiting");
    expect(text).not.toContain("Only for us");
  });

  it("REL-18 counts them for the sidebar, and reading one app leaves the other as it was", async () => {
    expect(await waiting(ids.consultant, "field")).toEqual({ count: 2, version: "9.1.0" });
    expect(await waiting(ids.consultant, "staff")).toEqual({ count: 1, version: "9.1.0" });
    expect((await staff("/me/whats-new/read?app=field", ids.consultant, { version: "9.1.0" })).status).toBe(204);
    expect(await waiting(ids.consultant, "field")).toBeUndefined();
    expect(await waiting(ids.consultant, "staff")).toEqual({ count: 1, version: "9.1.0" });
    // Somebody else's count is their own.
    expect(await waiting(ids.billing, "staff")).toEqual({ count: 2, version: "9.1.0" });
  });

  it("REL-18 an old page left open never marks a newer release unread again", async () => {
    expect((await staff("/me/whats-new/read?app=field", ids.consultant, { version: "9.0.0" })).status).toBe(204);
    expect(await waiting(ids.consultant, "field")).toBeUndefined();
  });

  it("REL-18 reading keeps the person's other choices", async () => {
    await t.owner.db.execute(sql`update app.user_preferences set sidebar_collapsed = true where staff_id = ${ids.consultant}::uuid`);
    await staff("/me/whats-new/read?app=staff", ids.consultant, { version: "9.1.0" });
    const [row] = await t.owner.db.execute<{ c: boolean; s: string; f: string }>(
      sql`select sidebar_collapsed as c, read_release_staff as s, read_release_field as f from app.user_preferences where staff_id = ${ids.consultant}::uuid`,
    );
    expect(row).toEqual({ c: true, s: "9.1.0", f: "9.1.0" });
  });

  it("REL-18 refuses an app or a release it does not have, and works with sign-in off", async () => {
    expect((await staff("/me/whats-new?app=portal", ids.billing)).status).toBe(400);
    expect((await staff("/me/whats-new/read?app=staff", ids.billing, { version: "10.0.0" })).status).toBe(400);
    const nobody = await json<WhatsNew>(staff("/me/whats-new", null));
    expect(nobody.releases.some((r) => r.unread)).toBe(false);
    expect((await staff("/me/whats-new/read", null, { version: "9.1.0" })).status).toBe(401);
  });
});

describe("REL-17 the console's Releases", () => {
  it("REL-17 lists what waits, then every version, with where it runs and what only operators see", async () => {
    const page = await json<PlatformReleases>(operator("/releases", ids.support));
    expect(page.environment).toBe("dev");
    expect(page.items.map((r) => [r.version, r.running, r.notes.length, r.sent.length])).toEqual([
      [null, true, 1, 0],
      ["9.1.0", false, 3, 0],
      ["9.0.0", false, 1, 0],
      ["8.0.0", false, 1, 0],
    ]);
    expect(page.items[1]!.notes.at(-1)).toMatchObject({ kind: "internal", pull: 9 });
  });

  it("REL-06 emails the notes in the agency's language, and keeps who sent them and to whom", async () => {
    await t.owner.db.execute(sql`update platform.tenants set default_language = 'es' where id = ${ids.tk}::uuid`);
    const res = await operator("/releases/9.1.0/send", ids.admin, { tenantId: ids.tk, email: "Lead@TK.example.test" });
    expect(res.status, await res.clone().text()).toBe(204);
    const mail = email.sent.at(-1)!;
    expect(mail.to).toBe("lead@tk.example.test");
    expect(mail.fromName).toBe("Tendline");
    expect(mail.text).toContain("Customers (es)");
    expect(mail.text).not.toContain("Only for us");

    const sent = (await json<PlatformReleases>(operator("/releases", ids.admin))).items.find((r) => r.version === "9.1.0")!.sent;
    expect(sent).toMatchObject([{ email: "lead@tk.example.test", by: "Ines Admin", tenant: { id: ids.tk } }]);
    const log = await json<OperatorEventPage>(operator("/audit", ids.admin));
    expect(log.items[0]).toMatchObject({ action: "release_notes_sent", tenant: { id: ids.tk }, detail: { version: "9.1.0", email: "lead@tk.example.test" } });
  });

  it("REL-06 only a platform admin sends, and only a numbered release with something in it", async () => {
    const to = { tenantId: ids.demo, email: "lead@demo.example.test" };
    const before = email.sent.length;
    expect((await operator("/releases/9.1.0/send", ids.support, to)).status).toBe(403);
    expect((await operator("/releases/next/send", ids.admin, to)).status).toBe(404);
    expect((await operator("/releases/9.1.0/send", ids.admin, { ...to, email: "lead" })).status).toBe(400);
    expect((await operator("/releases/9.1.0/send", ids.admin, { ...to, tenantId: "00000000-0000-4000-8000-000000000000" })).status).toBe(400);
    expect(email.sent).toHaveLength(before);
  });

  it("REL-06 says so when the email does not go, and keeps no record of it", async () => {
    const broken = { ...memoryEmail(), send: () => Promise.reject(new Error("no server")) };
    const res = await operator("/releases/9.0.0/send", ids.admin, { tenantId: ids.demo, email: "lead@demo.example.test" }, broken);
    expect(res.status).toBe(503);
    expect((await json<PlatformReleases>(operator("/releases", ids.admin))).items.find((r) => r.version === "9.0.0")!.sent).toEqual([]);
  });

  it("REL-06 sends one agency at most 5 in an hour", async () => {
    for (let i = 0; i < 5; i++) expect((await operator("/releases/9.0.0/send", ids.admin, { tenantId: ids.demo, email: "lead@demo.example.test" })).status).toBe(204);
    expect((await operator("/releases/9.0.0/send", ids.admin, { tenantId: ids.demo, email: "lead@demo.example.test" })).status).toBe(429);
  });

  it("TEN-06 an agency's own staff can't read the sent notes", async () => {
    expect(await t.app.db.execute(sql`select 1 from platform.release_note_sends`)).toHaveLength(0);
  });
});
