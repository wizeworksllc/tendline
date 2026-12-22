// VISIT-21 (D-94): what the consultant's visit screen shows around the visit:
// the address, the units left, the values of last time, the newest signed note
// by anyone on the team and who to call. Synthetic people only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import { LAST_NOTE_WORDS, type ClientDetail, type FacilityList, type MyVisit, type RegionalCenterDetail, type RegionalCenterSummary, type StaffDetail } from "@tendline/contracts";
import { createApp } from "../src/app.ts";

let t: TestDatabase;
const send = (path: string, method = "GET", body?: object, staff?: string) =>
  createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true }).request(`http://x/api/v1${path}`, {
    method,
    headers: { host: "app.demo.localhost", "content-type": "application/json", ...(staff ? { "x-tendline-dev-staff": staff } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
const json = async <T>(res: Response | Promise<Response>) => (await (await res).json()) as T;
const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);

let tenantId: string;
let me: string;
let teammate: string;
let both: string;
let client: string;
let facility: string;
let goalId: string;
let template: string;

const run = <T extends Record<string, unknown>>(q: ReturnType<typeof sql>) => withTenant(t.app.db, { tenantId }, (tx) => tx.execute<T>(q));
const person = async (name: string, roles: string[]) =>
  (await json<StaffDetail>(send("/staff", "POST", { name, email: `${name.toLowerCase().replace(/ /g, ".")}@demo.example.test`, roles, title: roles[0] }))).id;
const mine = (id: string, who = me) => json<MyVisit>(send(`/me/visits/${id}`, "GET", undefined, who));

/** A visit `hours` from now. One in the past has been checked into, and out of unless it still runs. */
async function addVisit(staffId: string, hours: number, status: string, at: { facility?: boolean; open?: boolean; location?: string } = {}) {
  const start = sql`now() + make_interval(hours => ${hours}::int)`;
  const came = status !== "scheduled" && status !== "missed";
  const [row] = await run<{ id: string }>(sql`insert into app.visits (authorization_id, client_id, staff_id, scheduled_start, scheduled_end, status, location_type, facility_id, check_in_at, check_out_at)
    select a.id, a.client_id, ${staffId}, ${start}, ${start} + interval '1 hour', ${status}, ${at.location ?? (at.facility ? "facility" : "home")}, ${at.facility ? facility : null},
      ${came ? start : sql`null::timestamptz`}, ${came && !at.open ? sql`${start} + interval '50 minutes'` : sql`null::timestamptz`}
    from app.authorizations a where a.client_id = ${client} limit 1 returning id`);
  return row!.id;
}
const addNote = (visitId: string, version: number, text: string, by: string, signed = true) =>
  run(sql`insert into app.individual_notes (client_id, visit_id, version, template_id, answers, created_by, updated_by, submitted_at, submitted_by)
    values ((select client_id from app.visits where id = ${visitId}), ${visitId}, ${version}, ${template}, ${JSON.stringify({ mood: "Calm", what: text })}::jsonb, ${by}, ${by}, ${signed ? sql`now()` : sql`null`}, ${signed ? by : null})`);
const addGoal = (visitId: string, count: number) => run(sql`insert into app.visit_goal_data (visit_id, goal_id, count) values (${visitId}, ${goalId}, ${count})`);
const addBehavior = (visitId: string, count: number) => run(sql`insert into app.visit_behaviors (visit_id, behavior, count) values (${visitId}, 'Leaves the room', ${count})`);

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({
    ownerUrl: t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner"),
    tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)),
    withLocalDomains: true,
  });
  tenantId = (await resolveTenant(t.app.db, "app.demo.localhost"))!.tenantId;
  me = await person("Mo Mine", ["consultant"]);
  teammate = await person("Tia Teammate", ["consultant"]);
  both = await person("Bo Billing", ["billing"]);
  const bcba = await person("Bea Bcba", ["bcba"]);
  await run(sql`update app.staff set phone = '5595550142' where id = ${bcba}`);
  const center = (await json<{ items: RegionalCenterSummary[] }>(send("/settings/regional-centers"))).items.find((c) => c.name === "Bayside Regional Center (fictional)")!;
  const service = (await json<RegionalCenterDetail>(send(`/settings/regional-centers/${center.id}`))).services.find((s) => s.kind !== null)!;
  client = (await json<ClientDetail>(send("/clients", "POST", { firstName: "Cora", lastName: "Fixture", dob: "2013-04-04", regionalCenterId: center.id, services: [service.kind], bcbaId: bcba }))).id;
  await run(sql`update app.clients set address_line = '9 Made Up Way', city = 'Fresno' where id = ${client}`);
  await send(`/clients/${client}/authorizations`, "POST", { vendorServiceId: service.id, number: "55500301", startDate: day(-90), endDate: day(60), unitsAuthorized: 80 });
  facility = (await json<FacilityList>(send("/settings/facilities", "POST", { name: "Maple Home", type: "group_home", addressLine: "1 Fake Lane", city: "Fresno", zip: "93701" }))).items.find((f) => f.name === "Maple Home")!.id;
  await run(sql`update app.facilities set phone = '5595550100' where id = ${facility}`);
  goalId = (await run<{ id: string }>(sql`insert into app.goals (client_id, name, measure, method, service, target, direction)
    values (${client}, 'Asks for a break', 'Signs or says break', 'count', ${service.kind}, 4, 'at_least') returning id`))[0]!.id;
  const contact = (name: string, relationship: string, phone: string | null, release: string | null) =>
    run(sql`insert into app.client_contacts (client_id, name, relationship, phone, email, language, release_expires_on) values (${client}, ${name}, ${relationship}, ${phone}, 'contact@demo.example.test', 'es', ${release})`);
  await contact("Paz Parent", "parent", "5595550111", null);
  await contact("Nick No Phone", "parent", null, null);
  await contact("Ned Neighbor", "other", "5595550112", null);
  await contact("Tess Teacher", "other", "5595550113", day(30));
  template = (await run<{ id: string }>(sql`insert into app.note_templates (service, name, version, fields)
    select ${service.kind}, 'Test note', coalesce(max(version), 0) + 1, ${JSON.stringify([
      { key: "mood", label: "Mood", kind: "text", required: true },
      { key: "what", label: "What happened", kind: "long_text", required: true },
    ])}::jsonb from app.note_templates where service = ${service.kind} returning id`))[0]!.id;
}, 120_000);

afterAll(async () => {
  await t?.drop();
});

describe("VISIT-21 what the visit screen shows around the visit (D-94)", () => {
  it("VISIT-21 has no values of last time and no last note on a first visit", async () => {
    const first = await addVisit(me, 20, "scheduled");
    expect(await mine(first)).toMatchObject({ lastTime: { goals: [], behaviors: [] }, lastNote: null });
  });

  it("VISIT-20 VISIT-21 shows the newest signed note and values from before this visit, by a teammate too, and never a draft or a later one", async () => {
    const old = await addVisit(me, -80, "approved");
    await addNote(old, 1, "The old note.", me);
    await addGoal(old, 1);
    await addBehavior(old, 9);
    const theirs = await addVisit(teammate, -50, "submitted");
    await addNote(theirs, 1, `Waited for a turn. ${"More words here. ".repeat(60)}`, teammate);
    await addGoal(theirs, 3);
    await addBehavior(theirs, 4);
    const draft = await addVisit(teammate, -26, "in_progress");
    await addNote(draft, 1, "Half a thought", teammate, false);
    const now = await addVisit(me, -1, "in_progress", { open: true });
    await addBehavior(now, 0);
    const later = await addVisit(teammate, 0, "approved");
    await addNote(later, 1, "After this one began.", teammate);

    const v = await mine(now);
    expect(v.lastNote).toMatchObject({ noteId: expect.any(String), visitId: theirs, staff: "Tia Teammate", status: "submitted", minutes: 50 });
    expect(v.lastNote!.words).toMatch(/^Waited for a turn\./);
    expect(v.lastNote!.words!.length).toBeLessThanOrEqual(LAST_NOTE_WORDS + 1);
    expect(v.lastTime).toEqual({ goals: [{ goalId, value: 3 }], behaviors: [{ behavior: "Leaves the room", count: 4, seconds: 0 }] });
    // The row in the audit log names the note that was shown.
    const [row] = await run<{ after: string }>(sql`select row_to_json(a)::text as after from app.audit_events a where a.action = 'view' and a.entity_id = ${now} order by a.at desc limit 1`);
    expect(row!.after).toContain(v.lastNote!.noteId);
    expect(row!.after).not.toContain("Waited for a turn");
  });

  it("VISIT-21 gives Billing no part of a note", async () => {
    const id = await addVisit(both, 30, "scheduled");
    expect((await mine(id, both)).lastNote).toBeNull();
  });

  it("VISIT-21 gives the address only until the visit is over", async () => {
    expect((await mine(await addVisit(me, 40, "scheduled"))).address).toEqual({ line: "9 Made Up Way", city: "Fresno" });
    expect((await mine(await addVisit(me, 42, "scheduled", { facility: true }))).address).toEqual({ line: "1 Fake Lane", city: "Fresno" });
    expect((await mine(await addVisit(me, 44, "scheduled", { location: "community" }))).address).toBeNull();
    expect((await mine(await addVisit(me, -10, "submitted"))).address).toBeNull();
  });

  it("VISIT-22 VISIT-03 gives what the location is checked against before check-in only: the home with the saved places, or the facility alone", async () => {
    const ahead = await addVisit(me, 50, "scheduled");
    expect((await mine(ahead)).placeCheck).toEqual({ address: null, places: [], radiusMeters: 150 });
    await run(sql`update app.clients set address_lat = 36.75, address_lng = -119.8, address_radius_m = 90 where id = ${client}`);
    await run(sql`update app.facilities set address_lat = 36.7, address_lng = -119.7 where id = ${facility}`);
    await run(sql`insert into app.client_places (client_id, name, lat, lng) values (${client}, 'Made Up Park', 36.76, -119.81)`);
    expect((await mine(ahead)).placeCheck).toEqual({ address: { lat: 36.75, lng: -119.8, radiusMeters: 90 }, places: [{ lat: 36.76, lng: -119.81, radiusMeters: null }], radiusMeters: 150 });
    expect((await mine(await addVisit(me, 52, "scheduled", { facility: true }))).placeCheck).toEqual({ address: { lat: 36.7, lng: -119.7, radiusMeters: null }, places: [], radiusMeters: 150 });
    expect((await mine(await addVisit(me, -3, "in_progress", { open: true }))).placeCheck).toBeNull();
    expect((await mine(await addVisit(me, -12, "submitted"))).placeCheck).toBeNull();
  });

  it("VISIT-22 says the address is new when the client moved after this person's last check-in, before a home visit only", async () => {
    const ahead = await addVisit(me, 54, "scheduled");
    await run(sql`update app.clients set address_changed_at = now() - interval '20 days' where id = ${client}`);
    expect((await mine(ahead)).newAddress).toBe(false);
    await run(sql`update app.clients set address_changed_at = now() where id = ${client}`);
    expect((await mine(ahead)).newAddress).toBe(true);
    expect((await mine(await addVisit(me, 56, "scheduled", { facility: true }))).newAddress).toBe(false);
    // A teammate who never went there has no old address to mix it up with.
    const never = await person("Nia Never", ["consultant"]);
    expect((await mine(await addVisit(never, 58, "scheduled"), never)).newAddress).toBe(false);
  });

  it("VISIT-15 VISIT-21 lists who to call: the facility's desk, the BCBA, and only contacts the reader may see with a phone", async () => {
    const id = await addVisit(me, 46, "scheduled", { facility: true });
    expect((await mine(id)).calls.map((c) => [c.kind, c.name])).toEqual([
      ["facility", "Maple Home"],
      ["bcba", "Bea Bcba"],
      ["contact", "Paz Parent"],
      ["contact", "Tess Teacher"],
    ]);
  });

  it("VISIT-21 stays closed to anyone but the consultant of the visit", async () => {
    const id = await addVisit(me, 48, "scheduled");
    expect((await send(`/me/visits/${id}`, "GET", undefined, teammate)).status).toBe(404);
  });
});
