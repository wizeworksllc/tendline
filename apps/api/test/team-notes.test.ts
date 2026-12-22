// VISIT-20 (D-93): everyone on an individual's team, and everyone assigned to a
// facility, reads every signed note there, whoever wrote it. Synthetic people only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import type { ClientDetail, ClientTeam, FacilityList, PlaceStaffList, RegionalCenterDetail, RegionalCenterSummary, StaffDetail, TeamNote, TeamNotes } from "@tendline/contracts";
import { createApp } from "../src/app.ts";

let t: TestDatabase;
const send = (path: string, method = "GET", body?: object, staff?: string, host = "app.demo.localhost") =>
  createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true }).request(`http://x/api/v1${path}`, {
    method,
    headers: { host, "content-type": "application/json", ...(staff ? { "x-tendline-dev-staff": staff } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
const json = async <T>(res: Response | Promise<Response>) => (await (await res).json()) as T;
const as = (staff: string, path: string) => send(path, "GET", undefined, staff);
const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);

let tenantId: string;
let owner: string;
let ops: string;
let billing: string;
let writer: string;
let teammate: string;
let placed: string;
let outsider: string;
let maple: string;
let pine: string;
let ana: string;
let bea: string;
let template: string;
const visit: Record<string, string> = {};

const run = <T extends Record<string, unknown>>(q: ReturnType<typeof sql>) => withTenant(t.app.db, { tenantId }, (tx) => tx.execute<T>(q));
const person = async (name: string, role: string) =>
  (await json<StaffDetail>(send("/staff", "POST", { name, email: `${name.toLowerCase().replace(/ /g, ".")}@demo.example.test`, roles: [role], title: role }))).id;
async function addVisit(key: string, clientId: string, hours: number, status: string) {
  const start = sql`now() + make_interval(hours => ${hours}::int)`;
  const [row] = await run<{ id: string }>(sql`insert into app.visits (authorization_id, client_id, staff_id, scheduled_start, scheduled_end, status, location_type, check_in_at, check_out_at)
    select a.id, a.client_id, ${writer}, ${start}, ${start} + interval '1 hour', ${status}, 'home', ${start}, ${start} + interval '50 minutes'
    from app.authorizations a where a.client_id = ${clientId} limit 1 returning id`);
  visit[key] = row!.id;
}
const addNote = (key: string, version: number, text: string, signed: boolean) =>
  run(sql`insert into app.individual_notes (client_id, visit_id, version, template_id, answers, created_by, updated_by, submitted_at, submitted_by)
    values ((select client_id from app.visits where id = ${visit[key]!}), ${visit[key]!}, ${version}, ${template}, ${JSON.stringify({ what: text })}::jsonb, ${writer}, ${writer}, ${signed ? sql`now()` : sql`null`}, ${signed ? writer : null})`);

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({
    ownerUrl: t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner"),
    tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)),
    withLocalDomains: true,
  });
  tenantId = (await resolveTenant(t.app.db, "app.demo.localhost"))!.tenantId;
  owner = await person("Olive Owner", "owner");
  ops = await person("Otto Ops", "operations");
  billing = await person("Bill Billing", "billing");
  writer = await person("Wren Writer", "consultant");
  teammate = await person("Tia Teammate", "consultant");
  placed = await person("Pat Placed", "consultant");
  outsider = await person("Oz Outsider", "consultant");
  const facility = async (name: string) =>
    (await json<FacilityList>(send("/settings/facilities", "POST", { name, type: "group_home", addressLine: "1 Fake Lane", city: "Fresno", zip: "93701" }))).items.find((f) => f.name === name)!.id;
  maple = await facility("Maple Home");
  pine = await facility("Pine Home");
  const centerId = (await json<{ items: RegionalCenterSummary[] }>(send("/settings/regional-centers"))).items[0]!.id;
  const service = (await json<RegionalCenterDetail>(send(`/settings/regional-centers/${centerId}`))).services[0]!.id;
  const client = async (firstName: string, lastName: string, number: string) => {
    const id = (await json<ClientDetail>(send("/clients", "POST", { firstName, lastName, dob: "2012-03-03", regionalCenterId: centerId, services: ["consulting"] }))).id;
    await send(`/clients/${id}/authorizations`, "POST", { vendorServiceId: service, number, startDate: day(-90), endDate: day(60), unitsAuthorized: 80 });
    await run(sql`update app.clients set facility_id = ${maple} where id = ${id}`);
    return id;
  };
  ana = await client("Ana", "Fixture", "55500201");
  bea = await client("Bea", "Sample", "55500202");
  template = (await run<{ id: string }>(sql`insert into app.note_templates (service, name, version, fields)
    select 'consulting', 'Test note', coalesce(max(version), 0) + 1, ${JSON.stringify([{ key: "what", label: "What happened", kind: "long_text", required: true }])}::jsonb
    from app.note_templates where service = 'consulting' returning id`))[0]!.id;
  await addVisit("ana", ana, -30, "approved");
  await addNote("ana", 1, "Ana asked for a break.", true);
  await addVisit("draft", ana, -5, "in_progress");
  await addNote("draft", 1, "Half a thought", false);
  await addVisit("bea", bea, -54, "sent_back");
  await addNote("bea", 1, "Bea waited for a turn.", true);
  await addNote("bea", 2, "Rewriting this now", false);
  await send(`/clients/${ana}/team`, "POST", { staffId: teammate, role: "consultant" }, owner);
}, 120_000);

afterAll(async () => {
  await t?.drop();
});

describe("VISIT-20 individual notes for the whole team (D-93)", () => {
  it("VISIT-20 shows a teammate the signed notes another consultant wrote, and never a draft", async () => {
    const list = await json<TeamNotes>(as(teammate, `/me/clients/${ana}/notes`));
    expect(list).toMatchObject({ total: 1, page: 1, items: [{ visitId: visit.ana, client: { id: ana, firstName: "Ana" }, staff: { name: "Wren Writer" }, status: "approved" }] });
    const note = await json<TeamNote>(as(teammate, `/me/team-notes/${visit.ana}`));
    expect(note).toMatchObject({ fields: [{ label: "What happened" }], answers: { what: "Ana asked for a break." } });
    expect((await as(teammate, `/me/team-notes/${visit.draft}`)).status).toBe(404);
  });

  it("VISIT-20 gives nothing to someone who is not on the team or assigned to the place", async () => {
    for (const path of [`/me/clients/${ana}/notes`, `/me/places/partners/${maple}/notes`, `/me/team-notes/${visit.ana}`]) expect((await as(outsider, path)).status, path).toBe(404);
    // On one individual's team, at the same facility as another: the second one's notes stay closed.
    for (const path of [`/me/clients/${bea}/notes`, `/me/places/partners/${maple}/notes`, `/me/team-notes/${visit.bea}`]) expect((await as(teammate, path)).status, path).toBe(404);
  });

  it("VISIT-20 shows a person assigned to a facility every signed note there, by initials, only while the assignment lasts", async () => {
    const made = await json<PlaceStaffList>(send("/place-assignments", "POST", { kind: "facility", placeId: maple, staffId: placed }, ops));
    const res = await as(placed, `/me/places/partners/${maple}/notes`);
    const text = await res.clone().text();
    expect((await json<TeamNotes>(res)).items).toMatchObject([
      { visitId: visit.ana, client: null, initials: "A.F." },
      { visitId: visit.bea, client: null, initials: "B.S.", status: "sent_back" },
    ]);
    expect(text).not.toMatch(/Fixture|Sample|Ana|Bea/);
    // The note as signed, not the rewrite under way.
    expect(await json<TeamNote>(as(placed, `/me/team-notes/${visit.bea}`))).toMatchObject({ client: null, initials: "B.S.", answers: { what: "Bea waited for a turn." } });

    // Only notes open up: not the individual, the visit, or another facility.
    for (const path of [`/me/clients/${ana}`, `/me/clients/${ana}/notes`, `/clients/${ana}`, `/visits/${visit.ana}`, `/visits/${visit.ana}/note`, `/me/places/partners/${pine}/notes`]) expect((await as(placed, path)).status, path).toBe(404);

    await send(`/place-assignments/${made.items.find((x) => x.staff.id === placed)!.id}/end`, "POST", undefined, ops);
    for (const path of [`/me/places/partners/${maple}/notes`, `/me/team-notes/${visit.ana}`]) expect((await as(placed, path)).status, path).toBe(404);
  });

  it("VISIT-20 closes an individual's notes when they leave the facility", async () => {
    await send("/place-assignments", "POST", { kind: "facility", placeId: maple, staffId: placed }, ops);
    await run(sql`update app.clients set facility_id = ${pine} where id = ${bea}`);
    expect((await json<TeamNotes>(as(placed, `/me/places/partners/${maple}/notes`))).items.map((x) => x.visitId)).toEqual([visit.ana]);
    expect((await as(placed, `/me/team-notes/${visit.bea}`)).status).toBe(404);
    await run(sql`update app.clients set facility_id = ${maple} where id = ${bea}`);
  });

  it("VISIT-20 names an individual the person also works with", async () => {
    const team = await json<ClientTeam>(send(`/clients/${ana}/team`, "POST", { staffId: placed, role: "consultant" }, owner));
    expect(team.members.some((m) => m.staff.id === placed)).toBe(true);
    expect((await json<TeamNotes>(as(placed, `/me/places/partners/${maple}/notes`))).items).toMatchObject([{ client: { firstName: "Ana" } }, { client: null }]);
  });

  it("VISIT-20 keeps whole notes from Billing, even at a facility it is assigned to", async () => {
    await send("/place-assignments", "POST", { kind: "facility", placeId: maple, staffId: billing }, ops);
    for (const path of [`/me/clients/${ana}/notes`, `/me/places/partners/${maple}/notes`, `/me/team-notes/${visit.ana}`]) expect((await as(billing, path)).status, path).toBe(403);
  });

  it("VISIT-20 PLAT-03 records who read which note", async () => {
    const rows = await run<{ via: string; client_id: string }>(sql`select detail->>'via' as via, client_id from app.audit_events where actor_id = ${placed} and entity = 'visit' and entity_id = ${visit.bea} and action = 'view'`);
    expect(rows).toEqual([{ via: "facility", client_id: bea }]);
  });
});
