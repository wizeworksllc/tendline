import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { importTenants } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import { zipServed, type PublicSite, type WebsiteSettings } from "@tendline/contracts";
import { createApp } from "../src/app.ts";

let t: TestDatabase;
const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true });
const call = (path: string, host: string, init?: RequestInit) =>
  app().request(`http://x/api/v1${path}`, { ...init, headers: { host, "content-type": "application/json", ...init?.headers } });
const put = (serviceZips: unknown, host = "app.demo.localhost") => call("/settings/website/zips", host, { method: "PUT", body: JSON.stringify({ serviceZips }) });
const message = async (res: Response) => ((await res.json()) as { error: { message: string } }).error.message;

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

describe("ZIP codes served (WEB-12)", () => {
  it("WEB-12 matches a ZIP code by itself or by its first 3 digits, and only a 5-digit one", () => {
    const zips = ["936", "93610"];
    expect(zipServed(zips, "93650")).toBe(true);
    expect(zipServed(zips, "93610")).toBe(true);
    expect(zipServed(zips, "93710")).toBe(false);
    expect(zipServed(zips, "936")).toBe(false);
    expect(zipServed([], "93650")).toBe(false);
  });

  it("WEB-12 keeps the list sorted without repeats, from text or a list, and the public site reads it", async () => {
    const res = await put("93710, 936\n93610 936;");
    expect(res.status).toBe(200);
    expect(((await res.json()) as WebsiteSettings).serviceZips).toEqual(["936", "93610", "93710"]);
    const site = (await (await call("/public/site", "demo.localhost")).json()) as PublicSite;
    expect(site.website.serviceZips).toEqual(["936", "93610", "93710"]);
    const other = (await (await call("/public/site", "tk.localhost")).json()) as PublicSite;
    expect(other.website.serviceZips).toEqual([]);
    expect(((await (await put("")).json()) as WebsiteSettings).serviceZips).toEqual([]);
  });

  it("WEB-12 refuses what is not a ZIP code, and too many", async () => {
    expect(await message(await put("9361"))).toBe('"9361" is not a ZIP code. Use 5 digits, or the first 3 for every ZIP that starts with them');
    expect(await message(await put("Fresno"))).toMatch(/^"Fresno" is not a ZIP code/);
    expect(await message(await put(Array.from({ length: 401 }, (_, i) => String(10000 + i))))).toBe("List 400 ZIP codes at most. Use 3-digit starts to cover more");
    expect(await message(await put(42))).toBe("Send the ZIP codes as a list");
  });
});
