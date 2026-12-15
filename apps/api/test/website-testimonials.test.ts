import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import type { PublicSite, Testimonial, WebsiteSettings } from "@tendline/contracts";
import { createApp } from "../src/app.ts";

let t: TestDatabase;
const staff = "app.demo.localhost";
const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true });
const call = (path: string, host: string, init?: RequestInit) =>
  app().request(`http://x/api/v1${path}`, { ...init, headers: { host, "content-type": "application/json", ...init?.headers } });
const message = async (res: Response) => ((await res.json()) as { error: { message: string } }).error.message;
const add = (body: unknown, host = staff) => call("/settings/website/testimonials", host, { method: "POST", body: JSON.stringify(body) });
const change = (id: string, body: unknown) => call(`/settings/website/testimonials/${id}`, staff, { method: "PATCH", body: JSON.stringify(body) });
const list = async (host = staff) => ((await (await call("/settings/website", host)).json()) as WebsiteSettings).testimonials;
const site = async () => (await (await call("/public/site", "demo.localhost")).json()) as PublicSite;

const quote = (en: string, es: string) => ({ en, es });
const night = { quote: quote("They came the same night.", "Vinieron esa misma noche."), role: "family", service: "crisis", consent: true };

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

describe("testimonials (WEB-15)", () => {
  it("WEB-15 adds a quote only with the person's written agreement, and keeps when it was confirmed", async () => {
    expect(await message(await add({ ...night, consent: undefined }))).toBe("Confirm the person agreed in writing to show their words on the website");
    const res = await add({ ...night, name: " Maria G. " });
    expect(res.status).toBe(201);
    const [q] = ((await res.json()) as { testimonials: Testimonial[] }).testimonials;
    expect(q).toMatchObject({ quote: night.quote, name: "Maria G.", role: "family", service: "crisis", position: 1, shown: true });
    expect(Date.parse(q!.consentedAt)).toBeGreaterThan(Date.now() - 60_000);
  });

  it("WEB-15 refuses one language alone, an unknown role or service, and a bad place", async () => {
    expect(await message(await add({ ...night, quote: quote("Great", "") }))).toBe("Enter the quote in English and in Spanish, or clear both");
    expect(await message(await add({ ...night, quote: quote("", "") }))).toBe("Enter the quote in English and in Spanish");
    expect(await message(await add({ ...night, role: "client" }))).toMatch(/^Who said it must be one of/);
    expect(await message(await add({ ...night, service: "dance" }))).toMatch(/^Service must be one of/);
    expect(await message(await add({ ...night, position: 0 }))).toBe("The place on the website is a whole number from 1 to 99");
  });

  it("WEB-15 keeps the agency's order, hides a quote from the website, and deletes one", async () => {
    await add({ quote: quote("Our staff know what to do now.", "Nuestro personal ya sabe qué hacer."), role: "provider", service: null, position: 2, consent: true });
    const before = await list();
    expect(before.map((q) => q.role)).toEqual(["family", "provider"]);
    const [first, second] = before;

    await change(first!.id, { position: 3 });
    expect((await list()).map((q) => q.role)).toEqual(["provider", "family"]);

    // A hidden quote stays in the settings, not on the website.
    await change(second!.id, { shown: false });
    expect((await site()).website.testimonials.map((q) => q.id)).toEqual([first!.id]);
    expect((await list()).map((q) => q.shown)).toEqual([false, true]);

    expect((await call(`/settings/website/testimonials/${second!.id}`, staff, { method: "DELETE" })).status).toBe(200);
    expect((await list()).map((q) => q.id)).toEqual([first!.id]);
    expect((await change(second!.id, { shown: true })).status).toBe(404);

    // Another agency sees none of them.
    expect(await list("app.tk.localhost")).toEqual([]);

    // The log keeps which quote changed and that consent was confirmed, never the words.
    const tenantId = (await resolveTenant(t.app.db, staff))!.tenantId;
    const rows = await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute<{ detail: Record<string, unknown> }>(sql`select detail from app.audit_events where entity = 'website_testimonial' order by at`),
    );
    expect(rows.map((r) => r.detail)).toEqual([{ consent: true }, { consent: true }, { fields: ["position"] }, { fields: ["shown"] }, { removed: true }]);
  });
});
