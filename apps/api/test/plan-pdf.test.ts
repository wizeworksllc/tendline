// CLIENT-02, PLAT-03: a plan version as a PDF. Read like the plan, audited as an
// export, and named without client data. Synthetic people only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { PDFDocument } from "pdf-lib";
import { importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import type { ClientDetail, PlanDetail, RegionalCenterSummary, StaffDetail } from "@tendline/contracts";
import { createApp } from "../src/app.ts";

let t: TestDatabase;
const host = "app.demo.localhost";
const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true });
const call = (path: string, init?: RequestInit) =>
  app().request(`http://x/api/v1${path}`, { ...init, headers: { host, "content-type": "application/json", ...init?.headers } });
const send = (path: string, method: string, body?: object) => call(path, { method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
const json = <T>(res: Response) => res.json() as Promise<T>;
const asStaff = (id: string) => ({ headers: { "x-tendline-dev-staff": id } });

let tenantId: string;
let planId: string;
let bcba: string;
let other: string;

const person = async (name: string, roles: string[]) =>
  (await json<StaffDetail>(await send("/staff", "POST", { name, email: `${name.toLowerCase().replace(/ /g, ".")}@demo.example.test`, roles, title: "Staff", region: "North" }))).id;

const exports = async () =>
  withTenant(t.app.db, { tenantId }, (tx) =>
    tx.execute<{ actor_id: string | null; client_id: string; detail: { format: string; version: number } }>(
      sql`select actor_id, client_id, detail from app.audit_events where entity = 'plan' and action = 'export' and entity_id = ${planId} order by at`,
    ),
  );

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({
    ownerUrl: t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner"),
    tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)),
    withLocalDomains: true,
  });
  tenantId = (await resolveTenant(t.app.db, host))!.tenantId;
  const center = (await json<{ items: RegionalCenterSummary[] }>(await call("/settings/regional-centers"))).items[0]!;
  bcba = await person("Pdf Bcba Fixture", ["bcba"]);
  other = await person("Pdf Other Fixture", ["bcba"]);
  const client = await json<ClientDetail>(
    await send("/clients", "POST", { firstName: "Pdf", lastName: "Fixture", dob: "2013-04-01", regionalCenterId: center.id, services: ["crisis"], bcbaId: bcba, uci: "7300001" }),
  );
  const plan = await json<PlanDetail>(await send("/plans", "POST", { clientId: client.id, type: "crisis" }));
  planId = plan.id;
  await send(`/plans/${planId}`, "PATCH", { key: "triggers", value: ["Loud rooms", "Changes to the bus route"] });
  await send(`/plans/${planId}`, "PATCH", { key: "deescalation", value: [{ title: "Give space", do: "Step back", say: "I'm here" }] });
});
afterAll(async () => {
  await t?.drop();
});

describe("plan PDF (CLIENT-02, PLAT-03)", () => {
  it("CLIENT-02 PLAT-03 a reader gets the plan as a private PDF named without client data, and the read is audited as an export", async () => {
    const res = await call(`/plans/${planId}/pdf`);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("application/pdf");
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    const disposition = res.headers.get("content-disposition")!;
    expect(disposition).toMatch(/^inline; filename="plan-v1-\d{4}-\d{2}-\d{2}\.pdf"$/);
    expect(disposition).not.toMatch(/Pdf|Fixture|7300001/);
    const doc = await PDFDocument.load(new Uint8Array(await res.arrayBuffer()));
    expect(doc.getPageCount()).toBeGreaterThan(0);
    expect(doc.getTitle()).toMatch(/· Version 1$/);
    expect(doc.getTitle()).not.toMatch(/Fixture/);

    const rows = await exports();
    expect(rows).toHaveLength(1);
    expect(rows[0]!.detail).toEqual({ format: "pdf", version: 1 });
    expect(rows[0]!.client_id).toBeTruthy();

    const saved = await call(`/plans/${planId}/pdf?download=1&lang=es`);
    expect(saved.status).toBe(200);
    expect(saved.headers.get("content-disposition")).toMatch(/^attachment; filename="plan-v1-/);
    expect((await PDFDocument.load(new Uint8Array(await saved.arrayBuffer()))).getTitle()).toMatch(/· Versión 1$/);
    expect(await exports()).toHaveLength(2);
  });

  it("CLIENT-02 PLAT-03 the client's own BCBA gets it; a BCBA without the client in scope does not, and nothing is audited for them", async () => {
    expect((await call(`/plans/${planId}/pdf`, asStaff(bcba))).status).toBe(200);
    const before = (await exports()).length;
    expect((await call(`/plans/${planId}/pdf`, asStaff(other))).status).toBe(404);
    expect(await exports()).toHaveLength(before);
    expect((await call("/plans/not-a-plan/pdf")).status).toBe(404);
  });
});
