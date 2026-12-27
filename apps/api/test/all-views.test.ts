// D-139: every list filter has an All choice that hides nothing. For each list, All counts at
// least the rows of every other choice, and shows them. Synthetic people only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { ALL_VIEW_PAGE, type ClientList, type QuestionList, type StaffDetail, type StaffList, type WebsiteMessageList } from "@tendline/contracts";
import { importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import { createApp } from "../src/app.ts";

let t: TestDatabase;
let tenantId: string;
let owner: string;
const host = "app.demo.localhost";
const call = (path: string, init?: RequestInit) =>
  createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true }).request(`http://x/api/v1${path}`, {
    ...init,
    headers: { host, "content-type": "application/json", ...(owner ? { "x-tendline-dev-staff": owner } : {}), ...init?.headers },
  });
const get = async <T>(path: string) => {
  const res = await call(path);
  expect(res.status, path).toBe(200);
  return (await res.json()) as T;
};
const person = async (name: string, roles: string[]) =>
  ((await (await call("/staff", { method: "POST", body: JSON.stringify({ name, email: `${name.toLowerCase().replace(/ /g, ".")}@demo.example.test`, roles, title: roles[0] }) })).json()) as StaffDetail).id;

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({ ownerUrl: t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner"), tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)), withLocalDomains: true });
  tenantId = (await resolveTenant(t.app.db, host))!.tenantId;
  owner = await person("Olive Test", ["owner"]);
}, 120_000);
afterAll(() => t?.drop());

describe("All hides nothing (D-139)", () => {
  it("D-139 STAFF-01 All lists the people who left beside those who work here", async () => {
    const left = await person("Lena Test", ["consultant"]);
    await withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`update app.staff set active = false where id = ${left}`));
    const all = await get<StaffList>("/staff?status=all");
    expect(all.items.map((s) => s.id)).toEqual(expect.arrayContaining([owner, left]));
    expect(all.counts.all).toBe(all.counts.active + all.counts.inactive);
    expect((await get<StaffList>("/staff")).items.map((s) => s.id)).not.toContain(left);
  });

  it("D-159 STAFF-01 sorts by a column both ways, and each page has the rows asked for", async () => {
    for (const name of ["Zora Test", "Abel Test", "Mona Test"]) await person(name, ["consultant"]);
    const names = async (q: string) => (await get<StaffList>(`/staff?status=all&page=1${q}`)).items.map((s) => s.name);
    const up = await names("&sort=name&size=100");
    expect(up).toEqual([...up].sort((a, b) => a.localeCompare(b)));
    expect(await names("&sort=-name&size=100")).toEqual([...up].reverse());
    // An unknown sort or size is the one the list starts with.
    expect(await names("&sort=email&size=7")).toEqual(up.slice(0, 10));
    expect((await get<StaffList>("/staff?status=all&page=99&size=10")).page).toBe(Math.ceil(up.length / 10));
  });

  it("D-159 CONTENT-10 questions sort and page; with no page asked, every one comes", async () => {
    await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute(sql`insert into app.office_questions (question, asked_by, asked_at)
        select 'Question ' || lpad(n::text, 2, '0'), ${owner}, now() - make_interval(hours => n) from generate_series(1, 12) n`),
    );
    const asked = async (q: string) => (await get<QuestionList>(`/questions?view=${q}`)).items.map((x) => x.question.slice(-2));
    // Waiting ones start with the longest wait, all of them with the newest.
    expect((await asked("open&page=1"))[0]).toBe("12");
    expect((await asked("all&page=1"))[0]).toBe("01");
    expect(await asked("all&page=1")).toHaveLength(10);
    expect(await asked("all&page=2")).toEqual(["11", "12"]);
    expect(await asked("all")).toHaveLength(12);
    expect((await asked("all&page=1&sort=-question"))[0]).toBe("12");
  });

  it("D-139 CLIENT-01 All counts every status", async () => {
    const all = await get<ClientList>("/clients?status=all");
    expect(all.total).toBe(all.counts.all);
    expect(all.counts.all).toBe(all.counts.active + all.counts.on_hold + all.counts.discharged);
  });

  it("D-139 WEB-16 All messages come a page at a time, newest first, and a page past the end is the last", async () => {
    await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute(sql`insert into app.website_messages (name, email, topic, body, lang, received_at, done_at)
        select 'Visitor ' || n, 'visitor@example.test', 'private_pay', 'Synthetic message', 'en', now() - make_interval(mins => n), case when n % 2 = 0 then now() end
        from generate_series(1, ${ALL_VIEW_PAGE + 5}::int) n`),
    );
    const first = await get<WebsiteMessageList>("/website-messages?view=all");
    expect(first.counts.all).toBe(first.counts.open + first.counts.done);
    expect(first.items).toHaveLength(10);
    expect(first.total).toBe(ALL_VIEW_PAGE + 5);
    expect(first.items[0]!.name).toBe("Visitor 1");
    const last = await get<WebsiteMessageList>("/website-messages?view=all&size=100&page=99");
    expect(last.page).toBe(Math.ceil((ALL_VIEW_PAGE + 5) / 100));
    expect(last.items).toHaveLength((ALL_VIEW_PAGE + 5) % 100);
  });

  it("D-139 every other list answers its All view with a count of everything", async () => {
    for (const [path, others] of [
      ["/time?view=all", ["waiting", "sent_back", "approved"]],
      ["/time-off?view=all", ["waiting", "approved", "declined"]],
      ["/referrals?view=all", ["open", "waitlisted", "accepted", "declined"]],
      ["/visits?view=all", ["cancelled"]],
    ] as const) {
      const { items, counts } = await get<{ items: unknown[]; counts: Record<string, number> }>(path);
      expect(items.length, path).toBe(Math.min(counts.all!, ALL_VIEW_PAGE));
      for (const o of others) expect(counts.all!, `${path} ${o}`).toBeGreaterThanOrEqual(counts[o]!);
    }
    expect((await get<QuestionList>("/questions?view=all")).counts.all).toBe(12);
  });
});
