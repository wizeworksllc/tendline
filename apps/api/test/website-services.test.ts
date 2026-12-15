import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import { CLIENT_SERVICES, type PublicSite, type WebsiteService, type WebsiteSettings } from "@tendline/contracts";
import { createApp } from "../src/app.ts";

let t: TestDatabase;
const staff = "app.demo.localhost";
const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true });
const call = (path: string, host: string, init?: RequestInit) =>
  app().request(`http://x/api/v1${path}`, { ...init, headers: { host, "content-type": "application/json", ...init?.headers } });
const message = async (res: Response) => ((await res.json()) as { error: { message: string } }).error.message;
const put = (kind: string, body: unknown, host = staff) => call(`/settings/website/services/${kind}`, host, { method: "PUT", body: JSON.stringify(body) });
const services = async (host = staff) => ((await (await call("/settings/website", host)).json()) as WebsiteSettings).services;
const site = async (host = "demo.localhost") => (await (await call("/public/site", host)).json()) as PublicSite;
const of = (list: WebsiteService[], kind: string) => list.find((s) => s.kind === kind)!;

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

describe("services page (WEB-13)", () => {
  it("WEB-13 starts every service with the default words, in the shared order", async () => {
    const list = await services();
    expect(list.map((s) => s.kind)).toEqual([...CLIENT_SERVICES]);
    expect(list.every((s) => !s.privatePay && s.summary === null && s.body === null && s.steps.length === 0)).toBe(true);
  });

  it("WEB-13 keeps the agency's own words and steps in both languages, and drops a blank step", async () => {
    const res = await put("crisis", {
      summary: { en: " For people whose behavior puts them at risk. ", es: "Para personas cuya conducta las pone en riesgo." },
      body: { en: "We come to you.\n\nDay or night.", es: "Vamos a usted.\n\nDe día o de noche." },
      steps: [
        { en: "Your coordinator sends a referral", es: "Su coordinador envía un referido" },
        { en: "", es: "" },
        { en: "We visit within a day", es: "Le visitamos en un día" },
      ],
    });
    expect(res.status).toBe(200);
    const crisis = of(await services(), "crisis");
    expect(crisis).toEqual({
      kind: "crisis",
      privatePay: false,
      summary: { en: "For people whose behavior puts them at risk.", es: "Para personas cuya conducta las pone en riesgo." },
      body: { en: "We come to you.\n\nDay or night.", es: "Vamos a usted.\n\nDe día o de noche." },
      steps: [
        { en: "Your coordinator sends a referral", es: "Su coordinador envía un referido" },
        { en: "We visit within a day", es: "Le visitamos en un día" },
      ],
    });
    // Clearing every field goes back to the default words.
    await put("crisis", { summary: { en: "", es: "" }, body: null, steps: [] });
    expect(of(await services(), "crisis")).toEqual({ kind: "crisis", privatePay: false, summary: null, body: null, steps: [] });
  });

  it("WEB-13 refuses words in one language, too many steps, a private crisis service and an unknown service", async () => {
    expect(await message(await put("fbs", { summary: { en: "For families", es: "" } }))).toBe("Enter the summary in English and in Spanish, or clear both");
    const step = { en: "a", es: "a" };
    expect(await message(await put("fbs", { steps: Array.from({ length: 7 }, () => step) }))).toBe("Enter 6 steps at most");
    expect(await message(await put("fbs", { steps: "one" }))).toBe("Send the steps as a list");
    expect(await message(await put("crisis", { privatePay: true }))).toBe("Only consulting and training can be offered privately");
    expect((await put("dance", {})).status).toBe(404);
  });

  it("WEB-13 shows a privately offered service on the website with no code, and keeps it off the referral form's list", async () => {
    // The demo agency is not vendored for consulting, so the website leaves it off until it is offered privately.
    expect((await site()).services.map((s) => s.kind)).not.toContain("consulting");
    await put("consulting", { privatePay: true, summary: { en: "For homes and day programs.", es: "Para residencias y programas de día." } });
    const shown = await site();
    expect(shown.services.find((s) => s.kind === "consulting")).toEqual({ kind: "consulting", codes: [], privatePay: true });
    expect(of(shown.website.services, "consulting").summary).toEqual({ en: "For homes and day programs.", es: "Para residencias y programas de día." });
    // A vendored service keeps its codes and is not private.
    expect(shown.services.find((s) => s.kind === "crisis")).toMatchObject({ privatePay: false });
    expect(shown.services.find((s) => s.kind === "crisis")!.codes.length).toBeGreaterThan(0);

    // Each agency sees only its own words.
    expect(of(await services("app.tk.localhost"), "consulting").privatePay).toBe(false);

    const tenantId = (await resolveTenant(t.app.db, staff))!.tenantId;
    const rows = await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute<{ detail: { kind: string } }>(sql`select detail from app.audit_events where entity = 'website_service' order by at desc limit 1`),
    );
    expect(rows.map((r) => r.detail)).toEqual([{ kind: "consulting" }]);
  });
});
