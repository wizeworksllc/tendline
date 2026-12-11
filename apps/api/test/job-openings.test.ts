import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import type { JobOpening, PublicSite } from "@tendline/contracts";
import { createApp } from "../src/app.ts";

let t: TestDatabase;
const staff = "app.demo.localhost";
const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true });
const call = (path: string, host: string, init?: RequestInit) =>
  app().request(`http://x/api/v1${path}`, { ...init, headers: { host, "content-type": "application/json", ...init?.headers } });
const message = async (res: Response) => ((await res.json()) as { error: { message: string } }).error.message;
const add = (body: unknown, host = staff) => call("/settings/website/roles", host, { method: "POST", body: JSON.stringify(body) });
const change = (id: string, body: unknown, host = staff) => call(`/settings/website/roles/${id}`, host, { method: "PATCH", body: JSON.stringify(body) });
const roles = async (res: Response) => ((await res.json()) as { roles: JobOpening[] }).roles;
const publicRoles = async (host = "demo.localhost") => ((await (await call("/public/site", host)).json()) as PublicSite).website.roles;

const ROLE = {
  title: { en: " Behavior consultant ", es: "Consultor de conducta" },
  area: { en: "Fresno and Madera counties", es: "Condados de Fresno y Madera" },
  description: { en: "Home visits.\n\nBilingual a plus.", es: "Visitas a domicilio.\n\nBilingüe es una ventaja." },
  schedule: "full_time",
};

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

describe("open roles (WEB-11)", () => {
  it("WEB-11 adds a role in both languages, in the agency's order, and shows it on the public site", async () => {
    const first = await add(ROLE);
    expect(first.status).toBe(201);
    const [role] = await roles(first);
    expect(role).toMatchObject({ title: { en: "Behavior consultant", es: "Consultor de conducta" }, schedule: "full_time", applyEmail: null, applyUrl: null, position: 1, open: true });
    const second = await roles(await add({ ...ROLE, title: { en: "Intake coordinator", es: "Coordinadora de admisión" }, schedule: "part_time", applyUrl: "https://jobs.example.test/intake", position: 2 }));
    expect(second.map((r) => r.title.en)).toEqual(["Behavior consultant", "Intake coordinator"]);
    expect((await publicRoles()).map((r) => r.title.en)).toEqual(["Behavior consultant", "Intake coordinator"]);
    expect(await publicRoles("tk.localhost")).toEqual([]);
  });

  it("WEB-11 keeps a closed role for the agency and takes it off the public site", async () => {
    const [role] = (await publicRoles()).filter((r) => r.title.en === "Intake coordinator");
    const after = await roles(await change(role!.id, { open: false }));
    expect(after.find((r) => r.id === role!.id)!.open).toBe(false);
    expect((await publicRoles()).map((r) => r.title.en)).toEqual(["Behavior consultant"]);
    await change(role!.id, { open: true, applyEmail: "Jobs@Demo.example.test", applyUrl: "" });
    const back = (await publicRoles()).find((r) => r.id === role!.id)!;
    expect(back).toMatchObject({ open: true, applyEmail: "jobs@demo.example.test", applyUrl: null });
  });

  it("WEB-11 refuses a role in one language, a bad schedule, a link that is not https and another agency's role", async () => {
    expect(await message(await add({ ...ROLE, title: { en: "Consultant", es: "" } }))).toBe("Enter the job title in English and in Spanish, or clear both");
    expect(await message(await add({ ...ROLE, area: { en: "", es: "" } }))).toBe("Enter the area in English and in Spanish");
    expect(await message(await add({ ...ROLE, schedule: "weekends" }))).toBe("Choose full time, part time or per diem");
    expect(await message(await add({ ...ROLE, applyUrl: "http://jobs.example.test" }))).toBe("The apply link starts with https://");
    expect(await message(await add({ ...ROLE, applyEmail: "jobs" }))).toBe("Apply email is not an email address");
    const [mine] = await publicRoles();
    expect((await change(mine!.id, { open: false }, "app.tk.localhost")).status).toBe(404);
    expect((await call(`/settings/website/roles/${mine!.id}`, "app.tk.localhost", { method: "DELETE" })).status).toBe(404);
  });

  it("WEB-11 removes a role and logs each change by name", async () => {
    const [mine] = await publicRoles();
    const res = await call(`/settings/website/roles/${mine!.id}`, staff, { method: "DELETE" });
    expect(res.status).toBe(200);
    expect((await roles(res)).some((r) => r.id === mine!.id)).toBe(false);
    const tenantId = (await resolveTenant(t.app.db, staff))!.tenantId;
    const rows = await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute<{ action: string; detail: Record<string, unknown> }>(sql`select action, detail from app.audit_events where entity = 'job_opening' order by at`),
    );
    expect(rows.map((r) => r.action)).toEqual(["create", "create", "update", "update", "update"]);
    expect(rows.at(-1)!.detail).toEqual({ removed: true });
  });
});
