import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import { DEFAULT_BLOCKS, MOVABLE_BLOCKS, type PublicSite, type WebsiteBlock, type WebsiteSettings } from "@tendline/contracts";
import { createApp } from "../src/app.ts";

let t: TestDatabase;
const staff = "app.demo.localhost";
const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true });
const call = (path: string, host: string, init?: RequestInit) =>
  app().request(`http://x/api/v1${path}`, { ...init, headers: { host, "content-type": "application/json", ...init?.headers } });
const message = async (res: Response) => ((await res.json()) as { error: { message: string } }).error.message;
const patch = (kind: string, body: unknown, host = staff) => call(`/settings/website/blocks/${kind}`, host, { method: "PATCH", body: JSON.stringify(body) });
const order = (kinds: unknown, host = staff) => call("/settings/website/blocks/order", host, { method: "PUT", body: JSON.stringify({ kinds }) });
const blocks = async (host = staff) => ((await (await call("/settings/website", host)).json()) as WebsiteSettings).blocks;
const kinds = (b: WebsiteBlock[]) => b.map((x) => x.kind);

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({
    ownerUrl: t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner"),
    tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)),
    withLocalDomains: true,
  });
});
afterAll(async () => {
  await t?.drop();
});

describe("home page sections (WEB-10)", () => {
  it("WEB-10 starts every agency with the top section first and the default order, on and off", async () => {
    const b = await blocks();
    expect(kinds(b)).toEqual(["hero", ...DEFAULT_BLOCKS.map((d) => d.kind)]);
    expect(b.map((x) => x.enabled)).toEqual([true, ...DEFAULT_BLOCKS.map((d) => d.enabled)]);
    expect(b.every((x) => x.title === null && x.body === null && x.facts.length === 0 && x.audiences.length === 0)).toBe(true);
  });

  it("WEB-10 keeps the agency's own words, facts and audience words, in both languages", async () => {
    const hero = await patch("hero", { title: { en: " Help at home ", es: "Ayuda en casa" }, body: { en: "In person.", es: "En persona." } });
    expect(hero.status).toBe(200);
    const facts = [
      { value: { en: "Day and night", es: "Día y noche" }, label: { en: "on-call crisis line", es: "línea de crisis de guardia" } },
      { value: { en: "English and Spanish", es: "Inglés y español" }, label: { en: "visits and plans", es: "visitas y planes" } },
    ];
    await patch("facts", { facts });
    await patch("audiences", { audiences: [{ audience: "family", title: { en: "For families", es: "Para familias" } }, { audience: "program", title: null, body: null }] });
    const b = await blocks();
    expect(b[0]).toMatchObject({ kind: "hero", title: { en: "Help at home", es: "Ayuda en casa" }, body: { en: "In person.", es: "En persona." } });
    expect(b.find((x) => x.kind === "facts")!.facts).toEqual(facts);
    // An audience with no words of its own keeps the default ones, so it is not kept.
    expect(b.find((x) => x.kind === "audiences")!.audiences).toEqual([{ audience: "family", title: { en: "For families", es: "Para familias" }, body: null }]);
    // Clearing both languages goes back to the default words.
    await patch("hero", { title: { en: "", es: "" } });
    expect((await blocks())[0]!.title).toBeNull();
  });

  it("WEB-10 refuses words in one language, fields a section does not have, too many facts and hiding the top", async () => {
    expect(await message(await patch("team", { title: { en: "Our people", es: "" } }))).toBe("Enter the heading in English and in Spanish, or clear both");
    expect(await message(await patch("articles", { body: { en: "News", es: "Noticias" } }))).toBe("This section has no text to change");
    expect(await message(await patch("team", { facts: [] }))).toBe("Only the facts strip has facts");
    const fact = { value: { en: "1", es: "1" }, label: { en: "a", es: "a" } };
    expect(await message(await patch("facts", { facts: [fact, fact, fact, fact, fact] }))).toBe("Enter 4 facts at most");
    expect(await message(await patch("facts", { facts: [{ value: fact.value }] }))).toBe("Send the fact 1 line under it as { en, es }");
    expect(await message(await patch("audiences", { audiences: [{ audience: "family" }, { audience: "family" }] }))).toBe("Each audience once: coordinator, family or program");
    expect(await message(await patch("hero", { enabled: false }))).toBe("The top of the page is always shown");
    expect((await patch("footer", { enabled: false })).status).toBe(404);
  });

  it("WEB-10 turns sections on and off, puts them in the agency's order, and logs who changed what", async () => {
    await patch("how", { enabled: true });
    await patch("facts", { enabled: false });
    const next = [...MOVABLE_BLOCKS].reverse();
    const res = await order(next);
    expect(res.status).toBe(200);
    const b = await blocks();
    expect(kinds(b)).toEqual(["hero", ...next]);
    expect(b.find((x) => x.kind === "how")!.enabled).toBe(true);
    expect(b.find((x) => x.kind === "facts")!.enabled).toBe(false);
    // Moving keeps the words.
    expect(b.find((x) => x.kind === "facts")!.facts).toHaveLength(2);

    expect(await message(await order(next.slice(1)))).toMatch(/^Send every section once, in order/);
    expect(await message(await order([...next.slice(1), "hero"]))).toMatch(/^Send every section once/);
    expect(await message(await order([next[0], ...next.slice(0, -1)]))).toMatch(/^Send every section once/);

    const tenantId = (await resolveTenant(t.app.db, staff))!.tenantId;
    const rows = await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute<{ detail: { kind?: string; fields: string[] } }>(sql`select detail from app.audit_events where entity = 'website_block' order by at desc limit 2`),
    );
    expect(rows.map((r) => r.detail)).toEqual([{ fields: ["order"] }, { kind: "facts", fields: ["enabled"] }]);
  });

  it("WEB-10 shows each agency only its own sections, and the public site reads them", async () => {
    expect(kinds(await blocks("app.tk.localhost"))).toEqual(["hero", ...DEFAULT_BLOCKS.map((d) => d.kind)]);
    const site = (await (await call("/public/site", "demo.localhost")).json()) as PublicSite;
    expect(kinds(site.website.blocks)).toEqual(["hero", ...[...MOVABLE_BLOCKS].reverse()]);
  });
});
