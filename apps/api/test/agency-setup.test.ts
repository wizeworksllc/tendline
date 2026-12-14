import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import type { Branding, GeneralSettings } from "@tendline/contracts";
import { createApp } from "../src/app.ts";

let t: TestDatabase;
const ownerUrl = () => t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner");
const tenantsDir = fileURLToPath(new URL("../../../tenants/", import.meta.url));
const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true });
const call = (path: string, host: string, init?: RequestInit) =>
  app().request(`http://x/api/v1${path}`, { ...init, headers: { host, "content-type": "application/json", ...init?.headers } });
const send = (body: unknown, host = "app.demo.localhost") => call("/settings/general/setup", host, { method: "PATCH", body: JSON.stringify(body) });
const branding = async (host = "app.demo.localhost") => (await (await call("/branding", host)).json()) as Branding;
const message = async (res: Response) => ((await res.json()) as { error: { message: string } }).error.message;
const setup = { displayName: "Demo Behavior Group", crisisLine: "(559) 555-0177", timeZone: "America/Denver", defaultLanguage: "es" };

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({ ownerUrl: ownerUrl(), tenantsDir, withLocalDomains: true });
});
afterAll(async () => {
  await t?.drop();
});

describe("agency setup on Settings: General (PLAT-07)", () => {
  it("PLAT-07 saves the name people see, crisis line, time zone and default language", async () => {
    const res = await send(setup);
    expect(res.status).toBe(200);
    expect(((await res.json()) as GeneralSettings).timeZone).toBe("America/Denver");
    const b = await branding();
    expect(b.displayName).toBe("Demo Behavior Group");
    expect(b.crisisLineNumber).toBe("(559) 555-0177");
    expect(b.defaultLanguage).toBe("es");
    expect(((await (await call("/settings/general", "app.demo.localhost")).json()) as GeneralSettings).timeZone).toBe("America/Denver");
  });

  it("PLAT-07 a blank crisis line clears it, and another agency keeps its own", async () => {
    await send({ ...setup, crisisLine: " " });
    expect((await branding()).crisisLineNumber).toBeNull();
    const tk = await branding("app.tk.localhost");
    expect(tk.displayName).not.toBe("Demo Behavior Group");
    expect(((await (await call("/settings/general", "app.tk.localhost")).json()) as GeneralSettings).timeZone).toBe("America/Los_Angeles");
  });

  it("PLAT-07 refuses an empty name, an unknown time zone and another language", async () => {
    expect(await message(await send({ ...setup, displayName: "  " }))).toBe("Enter the name people see");
    expect(await message(await send({ ...setup, timeZone: "Europe/Paris" }))).toBe("Choose a time zone");
    expect(await message(await send({ ...setup, defaultLanguage: "fr" }))).toBe("Choose English or Spanish");
    expect((await send({ ...setup, crisisLine: "5".repeat(41) })).status).toBe(400);
    // CLIENT-04: a placeholder cannot reach the cards.
    expect((await send({ ...setup, crisisLine: "(000) 000-0000" })).status).toBe(400);
  });

  it("PLAT-07 audits the change, and the tenant import leaves the agency's own values alone", async () => {
    const tenantId = (await resolveTenant(t.app.db, "app.demo.localhost"))!.tenantId;
    const [row] = await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute<{ detail: { fields: string[] } }>(sql`select detail from app.audit_events where entity = 'agency_settings' order by at desc limit 1`),
    );
    expect(row!.detail).toEqual({ fields: ["displayName", "crisisLine", "timeZone", "defaultLanguage"] });
    await send(setup);
    await importTenants({ ownerUrl: ownerUrl(), tenantsDir, withLocalDomains: true });
    const b = await branding();
    expect(b.displayName).toBe("Demo Behavior Group");
    expect(b.defaultLanguage).toBe("es");
    expect(((await (await call("/settings/general", "app.demo.localhost")).json()) as GeneralSettings).timeZone).toBe("America/Denver");
  });
});

describe("the crisis line is never the office number (PLAT-07, CLIENT-04)", () => {
  const code = async (res: Response) => ((await res.json()) as { error: { code: string } }).error.code;
  const patch = (path: string, body: unknown, host = "app.tk.localhost") => call(path, host, { method: "PATCH", body: JSON.stringify(body) });
  const tkSetup = { displayName: "T&K Innovators", crisisLine: "(559) 555-0199", timeZone: "America/Los_Angeles", defaultLanguage: "en" };
  const contact = { shortName: "T&K", supportEmail: "office@tk.example.org", supportPhone: "(559) 555-0142", privacyUrl: "", termsUrl: "" };

  it("PLAT-07 refuses a crisis line that is the main or the support phone, however it is typed", async () => {
    expect((await patch("/settings/general", { mainPhone: "(559) 555-0130" })).status).toBe(200);
    expect((await patch("/settings/branding/contact", contact)).status).toBe(204);
    const main = await patch("/settings/general/setup", { ...tkSetup, crisisLine: "559.555.0130" });
    expect(main.status).toBe(400);
    expect(await code(main)).toBe("CRISIS_LINE_SAME");
    const support = await patch("/settings/general/setup", { ...tkSetup, crisisLine: "1 (559) 555-0142" });
    expect(await code(support)).toBe("CRISIS_LINE_SAME");
    expect((await patch("/settings/general/setup", tkSetup)).status).toBe(200);
    expect((await branding("app.tk.localhost")).crisisLineNumber).toBe("(559) 555-0199");
  });

  it("PLAT-07 refuses a main or support phone that is the crisis line", async () => {
    expect(await code(await patch("/settings/general", { mainPhone: "(559) 555-0199" }))).toBe("CRISIS_LINE_SAME");
    expect(await code(await patch("/settings/branding/contact", { ...contact, supportPhone: "5595550199" }))).toBe("CRISIS_LINE_SAME");
    // Another agency's crisis line is not this one's: the demo agency may use the number.
    expect((await patch("/settings/general", { mainPhone: "(559) 555-0199" }, "app.demo.localhost")).status).toBe(200);
  });
});
