import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import { memoryEmail } from "@tendline/adapter-email";
import type { Release, ReleaseNote } from "@tendline/contracts";
import { releasesToEmail } from "../src/release-emails.ts";
import { runOnce } from "../src/run.ts";

const note = (id: string, apps: ReleaseNote["apps"], kind: ReleaseNote["kind"] = "new"): ReleaseNote => ({
  id,
  kind,
  apps,
  website: false,
  requirements: ["REL-19"],
  pull: null,
  en: { title: `${id} title`, text: `${id} text.` },
  es: kind === "internal" ? null : { title: `${id} título`, text: `${id} texto.` },
});
const all = { roles: null, place: null };
const january: Release = {
  version: "0.2.0",
  date: "2027-01-12",
  notes: [note("office", { staff: { roles: ["owner", "operations"], place: null } }), note("portal", { portal: all }), note("plumbing", {}, "internal"), note("operators", { console: all })],
};
const old: Release = { version: "0.1.0", date: "2026-10-01", notes: [note("ancient", { staff: all })] };

let t: TestDatabase;
let tenantId: string;

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({
    ownerUrl: t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner"),
    tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)),
    withLocalDomains: true,
  });
  tenantId = (await resolveTenant(t.app.db, "app.demo.localhost"))!.tenantId;
  await withTenant(t.app.db, { tenantId }, async (tx) => {
    const add = async (name: string, roles: string, extra: { active?: boolean; since?: string; read?: string } = {}) => {
      const [s] = await tx.execute<{ id: string }>(sql`
        insert into app.staff (name, email, roles, title, active, created_at)
        values (${name}, ${`${name}@demo.example.test`}, ${roles}::text[], 'Test', ${extra.active ?? true}, ${extra.since ?? "2026-01-05"}) returning id`);
      await tx.execute(sql`insert into app.user_preferences (staff_id, language, read_release_staff) values (${s!.id}, 'en', ${extra.read ?? null})`);
    };
    await add("owner", "{owner}");
    await add("ops", "{operations}");
    await add("both", "{owner,bcba}");
    await add("billing", "{billing}");
    await add("bcba", "{bcba}");
    await add("consultant", "{consultant}");
    await add("left", "{owner}", { active: false });
    await add("hired", "{owner}", { since: "2027-01-12T20:00:00Z" });
    await add("reader", "{operations}", { read: "0.2.0" });
  });
});
afterAll(async () => {
  await t?.drop();
});

/** One worker pass at this moment. Returns the release emails it sent. */
async function pass(releases: Release[], now: string, email = memoryEmail()) {
  await runOnce(t.app.db, { email, staffOrigin: "https://{host}", fieldOrigin: "https://{host}", portalOrigin: "https://{host}", releases, now: new Date(now) });
  return email.sent.filter((m) => m.subject.startsWith("Tendline was updated"));
}

describe("REL-19 the email after a release", () => {
  it("REL-19 only production has releases to email about", () => {
    expect(releasesToEmail("prod", [january])).toEqual([january]);
    for (const env of ["dev", "staging", "production", "", undefined]) expect(releasesToEmail(env, [january]), String(env)).toEqual([]);
  });

  it("REL-19 waits for the morning after a release at night", async () => {
    // 9 PM, midnight and 6:59 AM Pacific.
    for (const night of ["2027-01-13T05:00:00Z", "2027-01-13T08:00:00Z", "2027-01-13T14:59:00Z"]) expect(await pass([january, old], night), night).toEqual([]);
  });

  it("REL-19 goes once to each Owner and Operations person who has not read it, with no internal or console change", async () => {
    const sent = await pass([january, old], "2027-01-13T15:05:00Z");
    // Not billing, a BCBA or a consultant; not who left, who joined that day, or who read it in the app.
    expect(sent.map((m) => m.to).sort()).toEqual(["both@demo.example.test", "ops@demo.example.test", "owner@demo.example.test"]);
    const text = sent[0]!.text;
    expect(sent[0]!.subject).toBe("Tendline was updated: 2 changes");
    expect(text.indexOf("office title")).toBeLessThan(text.indexOf("portal title"));
    expect(text).toContain("https://app.demo.localhost/whats-new");
    for (const hidden of ["plumbing", "operators", "ancient"]) expect(text).not.toContain(hidden);
    expect(await pass([january, old], "2027-01-13T15:20:00Z")).toEqual([]);
  });

  it("REL-19 the next release sends only its own changes, and a failed email is tried again", async () => {
    const february: Release = { version: "0.3.0", date: "2027-02-02", notes: [note("february", { staff: all })] };
    const broken = memoryEmail();
    broken.send = () => Promise.reject(new Error("mail is down"));
    expect(await pass([february, january, old], "2027-02-03T16:00:00Z", broken)).toEqual([]);
    const sent = await pass([february, january, old], "2027-02-03T16:15:00Z");
    expect(sent.map((m) => m.to).sort()).toEqual(["both", "hired", "ops", "owner", "reader"].map((n) => `${n}@demo.example.test`));
    for (const m of sent) {
      expect(m.text).toContain("february title");
      expect(m.text).not.toContain("office title");
    }
  });

  it("REL-19 a release cut more than 30 days ago is not news", async () => {
    const march: Release = { version: "0.4.0", date: "2027-03-01", notes: [note("march", { staff: all })] };
    expect(await pass([march], "2027-04-02T17:00:00Z")).toEqual([]);
  });
});
