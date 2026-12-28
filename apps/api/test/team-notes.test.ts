// VISIT-20 (D-93): everyone on an individual's team, and everyone assigned to a
// facility, reads every submitted note there, whoever wrote it. VISIT-24,
// VISIT-25 (D-128): someone on the team writes a note with no visit, and the
// writer of a submitted note adds addenda under it. Synthetic people only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import type { ClientDetail, ClientTeam, FacilityList, IndividualNoteDraft, IndividualNotePage, MyNotes, NoteAddendum, NoteOptions, OfficeNotes, PlaceStaffList, RegionalCenterDetail, RegionalCenterSummary, StaffDetail, TeamNote, TeamNotes } from "@tendline/contracts";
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
let center: string;
let ana: string;
let bea: string;
let template: string;
const visit: Record<string, string> = {};
const note: Record<string, string> = {};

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
async function addNote(key: string, version: number, text: string, signed: boolean) {
  const [row] = await run<{ id: string }>(sql`insert into app.individual_notes (client_id, visit_id, version, template_id, answers, created_by, updated_by, submitted_at, submitted_by)
    values ((select client_id from app.visits where id = ${visit[key]!}), ${visit[key]!}, ${version}, ${template}, ${JSON.stringify({ what: text })}::jsonb, ${writer}, ${writer}, ${signed ? sql`now()` : sql`null`}, ${signed ? writer : null}) returning id`);
  if (signed || !note[key]) note[key] = row!.id;
}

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
  center = centerId;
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

describe("VISIT-20 clinical notes for the whole team (D-93)", () => {
  it("VISIT-20 shows a teammate the submitted notes another consultant wrote, and never a draft", async () => {
    const list = await json<TeamNotes>(as(teammate, `/me/clients/${ana}/notes`));
    expect(list).toMatchObject({ total: 1, page: 1, items: [{ noteId: note.ana, visitId: visit.ana, client: { id: ana, firstName: "Ana" }, staff: { name: "Wren Writer" }, status: "approved" }] });
    const one = await json<TeamNote>(as(teammate, `/me/team-notes/${note.ana}`));
    expect(one).toMatchObject({ fields: [{ label: "What happened" }], answers: { what: "Ana asked for a break." }, addenda: [], mine: false });
    expect((await as(teammate, `/me/team-notes/${note.draft}`)).status).toBe(404);
  });

  it("VISIT-20 gives nothing to someone who is not on the team or assigned to the place", async () => {
    for (const path of [`/me/clients/${ana}/notes`, `/me/team-notes/${note.ana}`]) expect((await as(outsider, path)).status, path).toBe(404);
    expect(await json<TeamNotes>(as(outsider, `/me/places/partners/${maple}/notes`))).toMatchObject({ items: [], total: 0 });
    // On one individual's team, at the same facility as another: the second one's notes stay closed.
    for (const path of [`/me/clients/${bea}/notes`, `/me/team-notes/${note.bea}`]) expect((await as(teammate, path)).status, path).toBe(404);
    expect((await json<TeamNotes>(as(teammate, `/me/places/partners/${maple}/notes`))).items.map((x) => x.noteId)).toEqual([note.ana]);
    expect((await as(outsider, "/me/places/partners/00000000-0000-4000-8000-000000000000/notes")).status).toBe(404);
  });

  it("VISIT-20 shows the office every submitted note at a facility, by name, with no assignment", async () => {
    expect((await json<TeamNotes>(as(owner, `/me/places/partners/${maple}/notes`))).items).toMatchObject([
      { noteId: note.ana, client: { firstName: "Ana" } },
      { noteId: note.bea, client: { firstName: "Bea" } },
    ]);
  });

  it("VISIT-20 shows a person assigned to a facility every submitted note there, by initials, only while the assignment lasts", async () => {
    const made = await json<PlaceStaffList>(send("/place-assignments", "POST", { kind: "facility", placeId: maple, staffId: placed }, ops));
    const res = await as(placed, `/me/places/partners/${maple}/notes`);
    const text = await res.clone().text();
    expect((await json<TeamNotes>(res)).items).toMatchObject([
      { noteId: note.ana, visitId: visit.ana, client: null, initials: "A.F." },
      { noteId: note.bea, visitId: visit.bea, client: null, initials: "B.S.", status: "sent_back" },
    ]);
    expect(text).not.toMatch(/Fixture|Sample|Ana|Bea/);
    // The note as submitted, not the rewrite under way.
    expect(await json<TeamNote>(as(placed, `/me/team-notes/${note.bea}`))).toMatchObject({ client: null, initials: "B.S.", answers: { what: "Bea waited for a turn." } });

    // Only notes open up: not the individual, the visit, or another facility.
    for (const path of [`/me/clients/${ana}`, `/me/clients/${ana}/notes`, `/clients/${ana}`, `/visits/${visit.ana}`, `/visits/${visit.ana}/note`]) expect((await as(placed, path)).status, path).toBe(404);
    expect((await json<TeamNotes>(as(placed, `/me/places/partners/${pine}/notes`))).total).toBe(0);

    await send(`/place-assignments/${made.items.find((x) => x.staff.id === placed)!.id}/end`, "POST", undefined, ops);
    expect((await json<TeamNotes>(as(placed, `/me/places/partners/${maple}/notes`))).total).toBe(0);
    expect((await as(placed, `/me/team-notes/${note.ana}`)).status).toBe(404);
  });

  it("VISIT-20 D-161 sorts, pages and searches a record's notes, and never finds someone by a name the reader does not see", async () => {
    const by = async (path: string) => (await json<TeamNotes>(as(owner, path))).items.map((x) => x.noteId);
    expect(await by(`/me/places/partners/${maple}/notes?sort=date`)).toEqual([note.bea, note.ana]);
    expect(await by(`/me/places/partners/${maple}/notes?sort=-client`)).toEqual([note.bea, note.ana]);
    expect(await json<TeamNotes>(as(owner, `/me/places/centers/${center}/notes?size=10`))).toMatchObject({ total: 2, items: [{ words: "Ana asked for a break." }, { client: { firstName: "Bea" } }] });
    expect((await json<TeamNotes>(as(teammate, `/me/places/centers/${center}/notes`))).items.map((x) => x.noteId)).toEqual([note.ana]);
    expect((await as(billing, `/me/places/centers/${center}/notes`)).status).toBe(403);
    expect((await as(owner, "/me/places/centers/00000000-0000-4000-8000-000000000000/notes")).status).toBe(404);

    const find = async (who: string, body: object) => (await json<TeamNotes>(send("/me/team-notes/search", "POST", body, who))).items.map((x) => x.noteId);
    expect(await find(owner, { of: "center", id: center, q: "bea" })).toEqual([note.bea]);
    expect(await find(owner, { of: "client", id: ana, q: "wren" })).toEqual([note.ana]);
    expect(await find(owner, { of: "client", id: ana, q: "nobody" })).toEqual([]);
    expect((await send("/me/team-notes/search", "POST", { of: "client", id: ana, q: "" }, owner)).status).toBe(400);
    expect((await send("/me/team-notes/search", "POST", { of: "agency", id: ana, q: "ana" }, owner)).status).toBe(404);

    const made = await json<PlaceStaffList>(send("/place-assignments", "POST", { kind: "facility", placeId: maple, staffId: placed }, ops));
    expect(await find(placed, { of: "facility", id: maple, q: "Bea" })).toEqual([]);
    expect((await find(placed, { of: "facility", id: maple, q: "wren" })).length).toBe(2);
    await send(`/place-assignments/${made.items.find((x) => x.staff.id === placed)!.id}/end`, "POST", undefined, ops);
  });

  it("VISIT-36 D-169 lists the agency's submitted notes in the office, with the reader's own drafts only", async () => {
    const all = await json<OfficeNotes>(as(owner, "/notes"));
    expect(all.items.map((x) => x.noteId)).toEqual(expect.arrayContaining([note.ana, note.bea]));
    expect(all.items.every((x) => x.state === "submitted")).toBe(true);
    expect(all).toMatchObject({ total: all.counts.all, counts: { drafts: 0, submitted: all.counts.all } });
    // The writer sees the draft too, and All hides neither.
    const own = await json<OfficeNotes>(as(writer, "/notes"));
    expect(own.counts.drafts).toBeGreaterThan(0);
    expect(own.counts.all).toBe(own.counts.drafts + own.counts.submitted);
    expect((await json<OfficeNotes>(as(writer, "/notes?status=drafts"))).items.every((x) => x.state === "draft" && x.staff.id === writer)).toBe(true);
    // By words typed, in the body. An address never holds a name.
    const found = await json<OfficeNotes>(send("/notes/search", "POST", { q: "Ana Fix" }, owner));
    expect(found.items.map((x) => x.noteId)).toContain(note.ana);
    expect(found.items.map((x) => x.noteId)).not.toContain(note.bea);
    // What a note says finds it too; a sign that means "anything" in a search is only itself.
    expect((await json<OfficeNotes>(send("/notes/search", "POST", { q: "waited for a turn" }, owner))).items.map((x) => x.noteId)).toEqual([note.bea]);
    expect((await json<OfficeNotes>(send("/notes/search", "POST", { q: "%" }, owner))).total).toBe(0);
    // One note says its template and how many there are about the person.
    expect(await json<TeamNote>(as(owner, `/me/team-notes/${note.ana}`))).toMatchObject({ template: { name: "Test note" }, about: 1 });
    // Someone outside the team, and Billing, get none of it.
    expect((await json<OfficeNotes>(as(outsider, "/notes"))).total).toBe(0);
    expect((await as(billing, "/notes")).status).toBe(403);
  });

  it("VISIT-20 closes an individual's notes when they leave the facility", async () => {
    await send("/place-assignments", "POST", { kind: "facility", placeId: maple, staffId: placed }, ops);
    await run(sql`update app.clients set facility_id = ${pine} where id = ${bea}`);
    expect((await json<TeamNotes>(as(placed, `/me/places/partners/${maple}/notes`))).items.map((x) => x.visitId)).toEqual([visit.ana]);
    expect((await as(placed, `/me/team-notes/${note.bea}`)).status).toBe(404);
    await run(sql`update app.clients set facility_id = ${maple} where id = ${bea}`);
  });

  it("VISIT-20 names an individual the person also works with", async () => {
    const team = await json<ClientTeam>(send(`/clients/${ana}/team`, "POST", { staffId: placed, role: "consultant" }, owner));
    expect(team.members.some((m) => m.staff.id === placed)).toBe(true);
    expect((await json<TeamNotes>(as(placed, `/me/places/partners/${maple}/notes`))).items).toMatchObject([{ client: { firstName: "Ana" } }, { client: null }]);
  });

  it("VISIT-20 keeps whole notes from Billing, even at a facility it is assigned to", async () => {
    await send("/place-assignments", "POST", { kind: "facility", placeId: maple, staffId: billing }, ops);
    for (const path of [`/me/clients/${ana}/notes`, `/me/places/partners/${maple}/notes`, `/me/team-notes/${note.ana}`]) expect((await as(billing, path)).status, path).toBe(403);
  });

  it("VISIT-20 PLAT-03 records who read which note", async () => {
    const rows = await run<{ via: string; client_id: string }>(sql`select detail->>'via' as via, client_id from app.audit_events where actor_id = ${placed} and entity = 'individual_note' and entity_id = ${note.bea} and action = 'view'`);
    expect(rows).toEqual([{ via: "facility", client_id: bea }]);
  });
});

describe("VISIT-24 VISIT-25 a note with no visit, and addenda (D-128)", () => {
  let draft: string;

  it("VISIT-36 VISIT-24 offers Add note only the individuals whose team the reader is on, and their own visits with no note", async () => {
    const mine = await json<NoteOptions>(as(teammate, "/me/notes/options"));
    expect(mine.clients.map((x) => x.id)).toEqual([ana]);
    expect(mine.templates).toContainEqual({ id: template, name: "Test note" });
    expect(mine.visits).toEqual([]);
    expect(await json<NoteOptions>(as(outsider, "/me/notes/options"))).toMatchObject({ clients: [], visits: [] });
    // The Owner reads notes and writes none.
    for (const who of [owner, billing]) expect((await as(who, "/me/notes/options")).status).toBe(403);
    // Two visits the reader did: only the one with no note shows.
    await addVisit("open", ana, -12, "approved");
    await run(sql`update app.visits set staff_id = ${teammate} where id in (${visit.open}, ${visit.ana})`);
    expect((await json<NoteOptions>(as(teammate, "/me/notes/options"))).visits).toMatchObject([{ id: visit.open, clientId: ana }]);
    await run(sql`update app.visits set staff_id = ${writer} where id = ${visit.ana}`);
  });

  it("VISIT-24 lets someone on the team start a note with no visit, and nobody else", async () => {
    expect((await json<TeamNotes>(as(teammate, `/me/clients/${ana}/notes`))).templates).toContainEqual({ id: template, name: "Test note" });
    // The writer only visits Ana; they are not on her team.
    expect((await json<TeamNotes>(as(writer, `/me/clients/${ana}/notes`))).templates).toEqual([]);
    expect((await as(writer, `/me/clients/${ana}/notes/new?template=${template}`)).status).toBe(403);
    expect((await send(`/me/clients/${ana}/notes`, "POST", { templateId: template, answers: {} }, writer)).status).toBe(403);
    expect((await as(outsider, `/me/clients/${ana}/notes/new?template=${template}`)).status).toBe(404);
    expect((await send(`/me/clients/${ana}/notes`, "POST", { templateId: template, answers: {} }, billing)).status).toBe(403);

    const blank = await json<IndividualNoteDraft>(as(teammate, `/me/clients/${ana}/notes/new?template=${template}`));
    expect(blank).toMatchObject({ id: null, visitId: null, note: null, lock: null, client: { id: ana }, template: { id: template } });
    const res = await send(`/me/clients/${ana}/notes`, "POST", { templateId: template, answers: { what: "Called the day program." } }, teammate);
    expect(res.status).toBe(201);
    const made = await json<IndividualNoteDraft>(res);
    expect(made).toMatchObject({ visitId: null, lock: null, note: { answers: { what: "Called the day program." }, submittedAt: null } });
    draft = made.id!;
  });

  it("VISIT-24 keeps a draft its writer's until it is submitted, then it never changes", async () => {
    expect((await json<IndividualNoteDraft>(as(teammate, `/notes/${draft}`))).note?.answers).toEqual({ what: "Called the day program." });
    for (const who of [writer, outsider, owner]) expect((await as(who, `/notes/${draft}`)).status).toBe(404);
    expect((await as(writer, `/me/team-notes/${draft}`)).status).toBe(404);
    expect((await json<TeamNotes>(as(writer, `/me/clients/${ana}/notes`))).total).toBe(1);
    expect((await json<MyNotes>(as(teammate, "/me/notes?status=drafts"))).items.map((n) => n.id)).toEqual([draft]);

    expect((await send(`/notes/${draft}`, "PUT", { answers: {} }, teammate)).status).toBe(200);
    expect((await send(`/notes/${draft}/submit`, "POST", undefined, teammate)).status).toBe(400);
    expect((await send(`/notes/${draft}`, "PUT", { answers: { what: "Talked with the day program about breaks." } }, teammate)).status).toBe(200);
    expect((await send(`/notes/${draft}`, "PUT", { answers: { what: "Not mine." } }, writer)).status).toBe(404);
    const done = await json<IndividualNoteDraft>(send(`/notes/${draft}/submit`, "POST", undefined, teammate));
    expect(done).toMatchObject({ lock: "submitted", note: { submittedBy: { name: "Tia Teammate" } } });
    expect((await send(`/notes/${draft}`, "PUT", { answers: { what: "Changed." } }, teammate)).status).toBe(400);

    // Everyone who works with Ana reads it now, the writer of her visits too.
    const list = await json<TeamNotes>(as(writer, `/me/clients/${ana}/notes`));
    expect(list.total).toBe(2);
    expect(list.items).toContainEqual(expect.objectContaining({ noteId: draft, visitId: null, status: null, service: "Test note", staff: expect.objectContaining({ name: "Tia Teammate" }) }));
    expect(await json<TeamNote>(as(writer, `/me/team-notes/${draft}`))).toMatchObject({ visitId: null, answers: { what: "Talked with the day program about breaks." }, mine: false });
    const mine = await json<MyNotes>(as(teammate, "/me/notes"));
    expect(mine).toMatchObject({ counts: { all: 1, drafts: 0, submitted: 1 }, total: 1, items: [{ id: draft, visitId: null, client: { id: ana }, service: "Test note", addenda: 0 }] });
  });

  it("VISIT-24 lists a person's own drafts and submitted notes, visits' notes too", async () => {
    const mine = await json<MyNotes>(as(writer, "/me/notes"));
    // One list: the drafts to finish first, then the submitted ones.
    expect(mine.items.slice(0, 2).map((n) => n.visitId).sort()).toEqual([visit.bea, visit.draft].sort());
    expect(mine.items.slice(2).map((n) => n.id).sort()).toEqual([note.ana, note.bea].sort());
    expect(mine).toMatchObject({ counts: { all: 4, drafts: 2, submitted: 2 }, total: 4, page: 1 });
    expect((await json<MyNotes>(as(writer, "/me/notes?status=submitted"))).items.map((n) => n.id).sort()).toEqual([note.ana, note.bea].sort());
  });

  it("VISIT-24 D-159 sorts and pages a person's own notes, in the list and in a search", async () => {
    const byName = await json<MyNotes>(as(writer, "/me/notes?sort=name"));
    const names = byName.items.map((n) => `${n.client.firstName} ${n.client.lastName}`);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
    const back = await json<MyNotes>(as(writer, "/me/notes?sort=-name"));
    expect(back.items[0]!.client.id).toBe(byName.items.at(-1)!.client.id);
    // The submitted ones first; a page past the end is the last one, and a size that is not a choice is 10.
    expect((await json<MyNotes>(as(writer, "/me/notes?sort=-state&size=3&page=9"))).items.map((n) => !!n.submittedAt)).toEqual([true, true, false, false]);
    const found = await json<MyNotes>(send("/me/notes/search", "POST", { q: "ana", sort: "-date", size: "25", page: "1" }, writer));
    const days = found.items.map((n) => `${n.start.day}T${n.start.time}`);
    expect(days).toEqual([...days].sort().reverse());
  });

  it("VISIT-24 finds a person's own notes by the individual's name, in the body and never the address", async () => {
    const found = await json<MyNotes>(send("/me/notes/search", "POST", { q: "ana" }, writer));
    expect(found.items.length).toBeGreaterThan(0);
    expect(found.items.every((n) => n.client.id === ana)).toBe(true);
    expect(found.total).toBe(found.items.length);
    expect((await json<MyNotes>(send("/me/notes/search", "POST", { q: "nobody by this name" }, writer))).items).toEqual([]);
  });

  it("VISIT-25 lets only the writer of a submitted note add an addendum, and the note stays as it is", async () => {
    expect((await send(`/notes/${draft}/addenda`, "POST", { body: "Not my note." }, writer)).status).toBe(403);
    expect((await send(`/notes/${draft}/addenda`, "POST", { body: "   " }, teammate)).status).toBe(400);
    expect((await send(`/notes/${note.draft}/addenda`, "POST", { body: "On a draft." }, writer)).status).toBe(400);
    const res = await send(`/notes/${draft}/addenda`, "POST", { body: "The call was on Tuesday, not Monday." }, teammate);
    expect(res.status).toBe(201);
    expect(await json<NoteAddendum[]>(res)).toMatchObject([{ body: "The call was on Tuesday, not Monday.", by: { name: "Tia Teammate" } }]);
    const read = await json<TeamNote>(as(writer, `/me/team-notes/${draft}`));
    expect(read).toMatchObject({ answers: { what: "Talked with the day program about breaks." }, addenda: [{ body: "The call was on Tuesday, not Monday." }] });
    expect((await json<TeamNote>(as(teammate, `/me/team-notes/${draft}`))).mine).toBe(true);

    // A visit's note takes one from its writer too, and the visit screen shows it.
    expect((await send(`/notes/${note.ana}/addenda`, "POST", { body: "Ana also asked for water." }, writer)).status).toBe(201);
    expect(await json<IndividualNotePage>(as(writer, `/visits/${visit.ana}/note`))).toMatchObject({ mine: true, addenda: [{ body: "Ana also asked for water." }] });
    expect((await json<MyNotes>(as(writer, "/me/notes"))).items.find((n) => n.id === note.ana)?.addenda).toBe(1);

    // An addendum is kept for good.
    await expect(run(sql`update app.note_addenda set body = 'Changed'`)).rejects.toThrow();
    await expect(run(sql`delete from app.note_addenda`)).rejects.toThrow();
  });
});
