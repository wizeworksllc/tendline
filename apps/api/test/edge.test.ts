// TEN-02: the edge's certificate check and app lookup. Synthetic agencies only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { importTenants, suffixDomains } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import { createEdgeApp, EDGE_APP_HEADER } from "../src/edge.ts";

let t: TestDatabase;
let edge: ReturnType<typeof createEdgeApp>;

const ask = (domain?: string) => edge.request(`http://x/tls-ask${domain === undefined ? "" : `?domain=${encodeURIComponent(domain)}`}`);
const route = (host?: string) => edge.request("http://x/route", { headers: host ? { "x-forwarded-host": host } : {} });
const setStatus = (slug: string, status: string) =>
  t.owner.db.execute(sql`update platform.tenants set status = ${status} where slug = ${slug}`);

beforeAll(async () => {
  t = await createTestDatabase();
  const ownerUrl = t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner");
  await importTenants({ ownerUrl, tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)), withLocalDomains: true });
  await setStatus("demo", "active");
  edge = createEdgeApp({ db: t.app.db });
});

afterAll(async () => {
  await t?.drop();
});

describe("TEN-02 certificate check", () => {
  it("says yes for an active agency's address, any case, with or without a port", async () => {
    expect((await ask("app.demo.localhost")).status).toBe(200);
    expect((await ask("Portal.Demo.Localhost")).status).toBe(200);
    expect((await ask("demo.localhost:443")).status).toBe(200);
  });

  it("says no for an address no agency holds", async () => {
    expect((await ask("app.stranger.example")).status).toBe(404);
  });

  it("refuses a request that names no domain", async () => {
    expect((await ask()).status).toBe(400);
  });

  it("says yes while an agency is onboarding, and no once it is suspended or closed", async () => {
    await setStatus("demo", "onboarding");
    expect((await ask("app.demo.localhost")).status).toBe(200);
    await setStatus("demo", "suspended");
    expect((await ask("app.demo.localhost")).status).toBe(404);
    await setStatus("demo", "closed");
    expect((await ask("app.demo.localhost")).status).toBe(404);
    await setStatus("demo", "active");
  });
});

describe("TEN-02 app lookup", () => {
  it("names the app that serves each kind of address", async () => {
    const appFor = async (host: string) => (await route(host)).headers.get(EDGE_APP_HEADER);
    expect(await appFor("app.demo.localhost")).toBe("staff");
    expect(await appFor("field.demo.localhost")).toBe("field");
    expect(await appFor("portal.demo.localhost")).toBe("portal");
    expect(await appFor("demo.localhost")).toBe("site");
  });

  it("answers 404 with no app for an unknown host, a missing host, or a suspended agency", async () => {
    for (const res of [await route("app.stranger.example"), await route()]) {
      expect(res.status).toBe(404);
      expect(res.headers.get(EDGE_APP_HEADER)).toBeNull();
    }
    await setStatus("demo", "suspended");
    expect((await route("app.demo.localhost")).status).toBe(404);
    await setStatus("demo", "active");
  });

  it("answers nothing else on its port", async () => {
    expect((await edge.request("http://x/api/v1/clients")).status).toBe(404);
  });
});

describe("TEN-02 nonprod addresses", () => {
  it("gives every surface an address under the cluster suffix", () => {
    expect(suffixDomains("demo", "dev.tendline.app").map((d) => `${d.kind} ${d.host}`)).toEqual([
      "app app.demo.dev.tendline.app",
      "field field.demo.dev.tendline.app",
      "portal portal.demo.dev.tendline.app",
      "website demo.dev.tendline.app",
    ]);
  });

  it("refuses a bad suffix, and local addresses with a suffix", async () => {
    const tenantsDir = fileURLToPath(new URL("../../../tenants/", import.meta.url));
    await expect(importTenants({ ownerUrl: "postgres://unused", tenantsDir, domainSuffix: "dev..tendline.app" })).rejects.toThrow("Not a domain suffix");
    await expect(importTenants({ ownerUrl: "postgres://unused", tenantsDir, domainSuffix: "dev.tendline.app", withLocalDomains: true })).rejects.toThrow("not both");
  });
});
