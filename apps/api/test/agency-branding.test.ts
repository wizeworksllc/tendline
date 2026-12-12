import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import type { Branding } from "@tendline/contracts";
import { createApp } from "../src/app.ts";

let t: TestDatabase;
const ownerUrl = () => t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner");
const tenantsDir = fileURLToPath(new URL("../../../tenants/", import.meta.url));
const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true });
const call = (path: string, host: string, init?: RequestInit) =>
  app().request(`http://x/api/v1${path}`, { ...init, headers: { host, "content-type": "application/json", ...init?.headers } });
const send = (path: string, body: unknown, method = "PATCH", host = "app.demo.localhost") =>
  call(`/settings/branding/${path}`, host, { method, body: JSON.stringify(body) });
const branding = async (host = "app.demo.localhost") => (await (await call("/branding", host)).json()) as Branding;
const tokens = async (host?: string) => ((await branding(host)).theme as { tokens: Record<string, string> }).tokens;
const message = async (res: Response) => ((await res.json()) as { error: { message: string } }).error.message;
const contact = { shortName: "Harbor", supportEmail: "Help@Demo.example.test", supportPhone: "(559) 555-0150", privacyUrl: "https://demo.example.test/privacy", termsUrl: "" };

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({ ownerUrl: ownerUrl(), tenantsDir, withLocalDomains: true });
});
afterAll(async () => {
  await t?.drop();
});

describe("agency branding on Settings: Branding (TEN-03, TEN-04)", () => {
  it("TEN-03 saves the short name, support contact and pages; a blank one clears it", async () => {
    expect((await send("contact", contact)).status).toBe(204);
    const b = await branding();
    expect(b.shortName).toBe("Harbor");
    expect(b.supportEmail).toBe("help@demo.example.test");
    expect(b.supportPhone).toBe("(559) 555-0150");
    expect(b.privacyUrl).toBe("https://demo.example.test/privacy");
    expect(b.termsUrl).toBeNull();
  });

  it("TEN-03 refuses a page that is not https and a bad email", async () => {
    expect(await message(await send("contact", { ...contact, privacyUrl: "http://demo.example.test/privacy" }))).toBe("Privacy page must start with https://");
    expect(await message(await send("contact", { ...contact, termsUrl: "not a page" }))).toBe("Terms page is not a web address");
    expect(await message(await send("contact", { ...contact, supportEmail: "help@demo" }))).toBe("Support email is not an email address");
  });

  it("TEN-03 saves the colours, picks text that reads on the primary, and keeps the other theme values", async () => {
    expect((await send("colors", { primary: "#1B3380", accent: "#fdb813" })).status).toBe(204);
    let tk = await tokens();
    expect(tk["--color-primary"]).toBe("#1b3380");
    expect(tk["--color-primary-content"]).toBe("#ffffff");
    expect(tk["--color-accent"]).toBe("#fdb813");
    expect(tk["--color-base-100"]).toBe("#fffdf8");
    await send("colors", { primary: "#ffd54f", accent: "" });
    tk = await tokens();
    expect(tk["--color-primary-content"]).toBe("#111111");
    expect(tk["--color-accent"]).toBeUndefined();
    expect(await message(await send("colors", { primary: "blue" }))).toBe("Primary colour must be a colour like #223f99");
    expect(await message(await send("colors", { primary: "" }))).toBe("Enter the primary colour");
  });

  it("TEN-04 saves the agency's names for sidebar pages, both languages or neither", async () => {
    const words = { clients: { en: "Learners", es: "Estudiantes" }, visits: { en: " ", es: "" } };
    expect((await send("words", { words }, "PUT")).status).toBe(204);
    expect((await branding()).terminology).toEqual({ clients: { en: "Learners", es: "Estudiantes" } });
    expect(await message(await send("words", { words: { clients: { en: "Learners", es: "" } } }, "PUT"))).toBe("Enter the name for clients in English and in Spanish, or clear both");
    expect(await message(await send("words", { words: { collapse: { en: "Fold", es: "Plegar" } } }, "PUT"))).toBe('"collapse" is not a page an agency can rename');
  });

  it("TEN-03 another agency keeps its own, the change is audited, and the import leaves it", async () => {
    expect((await branding("app.tk.localhost")).shortName).toBe("T&K");
    const tenantId = (await resolveTenant(t.app.db, "app.demo.localhost"))!.tenantId;
    const [row] = await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute<{ detail: { part: string; fields: string[] } }>(sql`select detail from app.audit_events where entity = 'agency_settings' order by at desc limit 1`),
    );
    expect(row!.detail).toEqual({ part: "branding", fields: ["clients"] });
    await importTenants({ ownerUrl: ownerUrl(), tenantsDir, withLocalDomains: true });
    expect((await branding()).terminology).toEqual({ clients: { en: "Learners", es: "Estudiantes" } });
    expect((await branding()).supportEmail).toBe("help@demo.example.test");
  });
});
