// VISIT-16, D-128: a submitted visit's service log as one PDF, named for its day and never
// the client, audited as an export; and GOAL-03 goal values on the visit page.
// Synthetic people only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import type { ClientDetail, ClientGoals, RegionalCenterDetail, RegionalCenterSummary, StaffDetail, VisitDetail, VisitGoalValues } from "@tendline/contracts";
import { createApp } from "../src/app.ts";

let t: TestDatabase;
const host = "app.demo.localhost";
const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true });
const call = (path: string, init?: RequestInit, on = host) =>
  app().request(`http://x/api/v1${path}`, { ...init, headers: { host: on, "content-type": "application/json", ...init?.headers } });
const send = (path: string, method: string, body?: object, headers: Record<string, string> = {}) =>
  call(path, { method, headers, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
const get = async <T>(path: string, headers: Record<string, string> = {}) => (await call(path, { headers })).json() as Promise<T>;
const as = (id: string) => ({ "x-tendline-dev-staff": id });

let tenantId: string;
let bcba: string;
let consultant: string;
let other: string;
let billing: string;
let clientId: string;
let authorizationId: string;
/** The kind of service the authorization is for: a goal of this service shows during its visits. */
let service: "crisis" | "fbs" | "consulting" | "training";
let today: string;

const inDays = (n: number) => new Date(Date.parse(`${today}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const person = async (name: string, roles: string[]) =>
  ((await (await send("/staff", "POST", { name, email: `${name.toLowerCase().replace(/ /g, ".")}@demo.example.test`, roles, title: roles[0] })).json()) as StaffDetail).id;

/** A visit with the consultant, `days` from today, checked in for 45 minutes; status in_progress until signed. */
let hour = 6;
async function visit(days: number, status = "in_progress") {
  hour += 1;
  const at = `${String(hour).padStart(2, "0")}:00`;
  const booked = (await (await send("/visits", "POST", { clientId, authorizationId, staffId: consultant, day: inDays(1), start: at, end: `${String(hour).padStart(2, "0")}:45`, location: "home" })).json()) as VisitDetail;
  await withTenant(t.app.db, { tenantId }, (tx) =>
    tx.execute(sql`update app.visits set scheduled_start = scheduled_start + make_interval(days => ${days - 1}), scheduled_end = scheduled_end + make_interval(days => ${days - 1}),
      check_in_at = scheduled_start + make_interval(days => ${days - 1}), check_out_at = scheduled_end + make_interval(days => ${days - 1}), check_in_method = 'qr', status = ${status}
      where id = ${booked.id}`),
  );
  return booked.id;
}
const putGoals = (visitId: string, items: object[], who = consultant, on = host) =>
  call(`/visits/${visitId}/goals`, { method: "PUT", body: JSON.stringify({ items }), headers: as(who) }, on);

const goal = { name: "Asks for a break", measure: "Signs or says break", method: "count", target: 4, direction: "at_least", metAfter: 2 };

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({
    ownerUrl: t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner"),
    tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)),
    withLocalDomains: true,
  });
  tenantId = (await resolveTenant(t.app.db, host))!.tenantId;
  today = (await withTenant(t.app.db, { tenantId }, (tx) => tx.execute<{ d: string }>(sql`select current_date::text as d`)))[0]!.d;
  const bay = (await get<{ items: RegionalCenterSummary[] }>("/settings/regional-centers")).items.find((c) => c.name === "Bayside Regional Center (fictional)")!;
  const svc = (await get<RegionalCenterDetail>(`/settings/regional-centers/${bay.id}`)).services.find((s) => s.kind !== null)!;
  service = svc.kind!;
  bcba = await person("Log Bcba", ["bcba"]);
  consultant = await person("Log Consultant", ["consultant"]);
  other = await person("Log Other", ["consultant"]);
  billing = await person("Log Billing", ["billing"]);
  const client = (await (await send("/clients", "POST", { firstName: "Registro", lastName: "Fixture", dob: "2013-04-04", regionalCenterId: bay.id, services: [service], uci: "7700002", bcbaId: bcba })).json()) as ClientDetail;
  clientId = client.id;
  const withAuth = (await (await send(`/clients/${clientId}/authorizations`, "POST", { vendorServiceId: svc.id, number: "77700012", startDate: inDays(-200), endDate: inDays(30), unitsAuthorized: 800 })).json()) as ClientDetail;
  authorizationId = withAuth.authorizations[0]!.id;
}, 120_000);

afterAll(async () => {
  await t?.drop();
});

/** The visit submitted, with a submitted note on the service's newest template (made here when the agency has none). */
async function sign(visitId: string) {
  await withTenant(t.app.db, { tenantId }, async (tx) => {
    await tx.execute(sql`insert into app.note_templates (service, version, name, fields)
      select ${service}, 1, 'Log template', '[{"key":"summary","label":"What happened","kind":"long_text","required":true},{"key":"safe","label":"Everyone safe","kind":"yes_no","required":true}]'::jsonb
      where not exists (select 1 from app.note_templates where service = ${service})`);
    await tx.execute(sql`insert into app.individual_notes (client_id, visit_id, template_id, answers, submitted_at, submitted_by)
      select (select client_id from app.visits where id = ${visitId}), ${visitId}, id, '{"summary":"Worked on asking for a break.","safe":true}'::jsonb, now(), ${consultant}
      from app.note_templates where service = ${service} order by version desc limit 1`);
    await tx.execute(sql`update app.visits set status = 'submitted', units = 3, submitted_at = now(), submitted_by = ${consultant} where id = ${visitId}`);
  });
}

describe("VISIT-16 service log", () => {
  it("VISIT-16 GOAL-03 D-128 makes the service log once the visit is submitted, with no note, named for the day, and audits it", async () => {
    const made = (await (await send(`/clients/${clientId}/goals`, "POST", { ...goal, service }, as(bcba))).json()) as ClientGoals;
    const id = await visit(-1);
    expect((await call(`/visits/${id}/service-log`, { headers: as(bcba) })).status).toBe(400);
    await putGoals(id, [{ goalId: made.items[0]!.id, count: 5 }]);
    // GOAL-03: the visit page reads each goal's value.
    const values = (await (await call(`/visits/${id}/goals`, { headers: as(bcba) })).json()) as VisitGoalValues;
    expect(values.items).toEqual([{ goal: expect.objectContaining({ name: goal.name }), value: 5, of: null }]);
    await sign(id);

    const res = await call(`/visits/${id}/service-log?lang=es`, { headers: as(bcba) });
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("application/pdf");
    const day = (await withTenant(t.app.db, { tenantId }, (tx) => tx.execute<{ d: string }>(sql`select check_in_at::date::text as d from app.visits where id = ${id}`)))[0]!.d;
    expect(res.headers.get("content-disposition")).toBe(`inline; filename="service-log-${day}.pdf"`);
    const text = new TextDecoder("latin1").decode(new Uint8Array(await res.arrayBuffer()));
    expect(text.startsWith("%PDF-")).toBe(true);
    // The document title is the kind of document, never the client.
    expect(text).not.toMatch(/Title \([^)]*Registro Fixture/);
    const [entry] = await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute<{ detail: Record<string, unknown> }>(sql`select detail from app.audit_events where entity_id = ${id} and action = 'export' order by at desc limit 1`),
    );
    expect(entry!.detail).toEqual({ format: "pdf", serviceLog: true });

    // D-140: the visit and its note are both submitted, so its goal data is locked.
    expect((await putGoals(id, [{ goalId: made.items[0]!.id, count: 6 }])).status).toBe(400);

    // The consultant reads their own; billing reads no visit records here; another agency finds nothing.
    expect((await call(`/visits/${id}/service-log`, { headers: as(consultant) })).status).toBe(200);
    expect((await call(`/visits/${id}/service-log`, { headers: as(billing) })).status).toBe(403);
    expect((await call(`/visits/${id}/service-log`, { headers: as(other) })).status).toBe(404);
    expect((await call(`/visits/${id}/service-log`, {}, "app.tk.localhost")).status).toBe(404);
  });

  it("D-140 GOAL-02 goal data goes with the note: it can still change after the visit is submitted, until the note is", async () => {
    const [made] = (await get<ClientGoals>(`/clients/${clientId}/goals`, as(bcba))).items;
    const id = await visit(-2);
    await sign(id);
    await withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`update app.visits set status = 'approved' where id = ${id}`));
    expect((await putGoals(id, [{ goalId: made!.id, count: 1 }])).status).toBe(400);
    const open = await visit(-3);
    await withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`update app.visits set status = 'submitted', submitted_at = now() where id = ${open}`));
    expect((await putGoals(open, [{ goalId: made!.id, count: 2 }])).status).toBe(200);
  });
});
