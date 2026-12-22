// VISIT-07: note fields that pick from the steps of the client's plan.
// Synthetic people only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import type {
  ClientDetail,
  NoteTemplatesPage,
  RegionalCenterDetail,
  RegionalCenterSummary,
  IndividualNotePage,
  StaffDetail,
  VisitDetail,
} from "@tendline/contracts";
import { createApp } from "../src/app.ts";

let t: TestDatabase;
const host = "app.demo.localhost";
const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true });
const call = (path: string, init?: RequestInit, as = host) =>
  app().request(`http://x/api/v1${path}`, { ...init, headers: { host: as, "content-type": "application/json", ...init?.headers } });
const send = (path: string, method: string, body?: object, headers: Record<string, string> = {}) =>
  call(path, { method, headers, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
const get = async <T>(path: string, headers: Record<string, string> = {}) => (await call(path, { headers })).json() as Promise<T>;

const agencyToday = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
const inDays = (n: number, from = agencyToday()) => {
  const d = new Date(`${from}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

let tenantId: string;
let clientId: string;
let crisisAuth: string;
let consultant: string;

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({
    ownerUrl: t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner"),
    tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)),
    withLocalDomains: true,
  });
  tenantId = (await resolveTenant(t.app.db, host))!.tenantId;
  // The imported holidays fall on fixed dates; these tests add their own.
  await withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`delete from app.holidays`));
  const centers = (await get<{ items: RegionalCenterSummary[] }>("/settings/regional-centers")).items;
  const center = await get<RegionalCenterDetail>(`/settings/regional-centers/${centers[0]!.id}`);
  const crisis = center.services.find((s) => s.kind === "crisis")!;
  clientId = ((await (
    await send("/clients", "POST", { firstName: "Ops", lastName: "Fixture", dob: "2012-05-05", regionalCenterId: center.id, services: ["crisis", "fbs"], uci: "7200001" })
  ).json()) as ClientDetail).id;
  const auth = async (vendorServiceId: string, number: string) =>
    ((await (
      await send(`/clients/${clientId}/authorizations`, "POST", { vendorServiceId, number, startDate: inDays(-10), endDate: inDays(80), unitsAuthorized: 400 })
    ).json()) as ClientDetail).authorizations.find((a) => a.number === number)!.id;
  crisisAuth = await auth(crisis.id, "OPS-C");
  consultant = ((await (
    await send("/staff", "POST", { name: "Lupe Fixture", email: "lupe.fixture@demo.example.test", roles: ["consultant"], title: "Consultant", region: "North", languages: ["en", "es"] })
  ).json()) as StaffDetail).id;
});
afterAll(async () => {
  await t?.drop();
});

const book = (authorizationId: string, day: string, start: string, extra: object = {}) =>
  send("/visits", "POST", { clientId, authorizationId, staffId: consultant, day, start, end: `${start.slice(0, 2)}:45`, location: "home", ...extra });

describe("Note fields from the plan's steps (VISIT-07)", () => {
  it("VISIT-07 a template takes a plan steps field, and the note lists the steps of the client's final plan for the service", async () => {
    const fields = [
      { key: "what", label: "What happened", kind: "long_text", required: true },
      { key: "steps_tried", label: "Interventions used", kind: "plan_steps", required: true },
    ];
    const saved = await send("/settings/note-templates", "POST", { service: "crisis", name: "Crisis note", fields });
    expect(saved.status).toBe(201);
    const crisis = (await get<NoteTemplatesPage>("/settings/note-templates")).templates.find((x) => x.service === "crisis")!;
    expect(crisis.fields.map((f) => f.kind)).toEqual(["long_text", "plan_steps"]);

    const visit = (await (await book(crisisAuth, inDays(3), "08:00")).json()) as VisitDetail;
    const before = await get<IndividualNotePage>(`/visits/${visit.id}/note`);
    expect(before.template?.fields.find((f) => f.key === "steps_tried")?.kind).toBe("plan_steps");
    expect(before.steps).toEqual([]);

    const plan = (await (await send("/plans", "POST", { clientId, type: "crisis" })).json()) as { id: string };
    await send(`/plans/${plan.id}`, "PATCH", {
      key: "deescalation",
      value: ["Give space", "Lower your voice", "Offer the blue blanket"].map((title) => ({ title, do: "Do it", say: "" })),
    });
    // Not final yet: nothing to pick.
    expect((await get<IndividualNotePage>(`/visits/${visit.id}/note`)).steps).toEqual([]);
    await withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`update app.plans set status = 'final', sent_at = now(), final_at = now() where id = ${plan.id}`));
    expect((await get<IndividualNotePage>(`/visits/${visit.id}/note`)).steps).toEqual(["Give space", "Lower your voice", "Offer the blue blanket"]);
  });
});
