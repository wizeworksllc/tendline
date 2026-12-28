// VISIT-23: the consultant app's page for one individual, in its tabs: what
// each tab holds, who sees it and what never goes in it. Synthetic people only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import type { ClientDetail, FacilityList, MyClient, MyClientGoals, MyClientPlans, MyClientProfile, MyClientVisits, MyPartner, MyServiceLogs, RegionalCenterDetail, RegionalCenterSummary, ServiceLogAttention, StaffDetail, TeamNotes } from "@tendline/contracts";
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
let mate: string;
let boss: string;
let billing: string;
let outsider: string;
let ana: string;
let newcomer: string;
let maple: string;
let template: string;
let goal: string;
const visit: Record<string, string> = {};

const run = <T extends Record<string, unknown>>(q: ReturnType<typeof sql>) => withTenant(t.app.db, { tenantId }, (tx) => tx.execute<T>(q));
const read = <T>(path: string, who = me, id = ana) => json<T>(send(`/me/clients/${id}${path}`, "GET", undefined, who));
const person = async (name: string, role: string) =>
  (await json<StaffDetail>(send("/staff", "POST", { name, email: `${name.toLowerCase().replace(/ /g, ".")}@demo.example.test`, roles: [role], title: role }))).id;
async function addVisit(key: string, staffId: string, hours: number, status: string, clientId = ana) {
  const start = sql`now() + make_interval(hours => ${hours}::int)`;
  const done = !["scheduled", "missed"].includes(status);
  const [row] = await run<{ id: string }>(sql`insert into app.visits (authorization_id, client_id, staff_id, scheduled_start, scheduled_end, status, location_type, check_in_at, check_out_at)
    select a.id, a.client_id, ${staffId}, ${start}, ${start} + interval '1 hour', ${status}, 'home', ${done ? start : sql`null`}, ${done ? sql`${start} + interval '50 minutes'` : sql`null`}
    from app.authorizations a where a.client_id = ${clientId} limit 1 returning id`);
  visit[key] = row!.id;
}
const addNote = (key: string, by: string, text: string, signed = true) =>
  run(sql`insert into app.individual_notes (client_id, visit_id, version, template_id, answers, created_by, updated_by, submitted_at, submitted_by)
    values ((select client_id from app.visits where id = ${visit[key]!}), ${visit[key]!}, 1, ${template}, ${JSON.stringify({ what: text })}::jsonb, ${by}, ${by}, ${signed ? sql`now()` : sql`null`}, ${signed ? by : null})`);
const addPlan = (type: string, title: string, version: number, status: string, steps: object[]) =>
  run(sql`insert into app.plans (client_id, template_id, type, title, version, status, sections, content, sent_at, final_at, created_by)
    select ${ana}, id, ${type}, ${title}, ${version}, ${status}, ${JSON.stringify([{ key: "steps", title: "Steps", kind: "steps", onCard: type === "crisis" }])}::jsonb, ${JSON.stringify({ steps })}::jsonb,
      ${status === "final" ? sql`now()` : sql`null`}, ${status === "final" ? sql`now()` : sql`null`}, ${boss}
    from app.plan_templates limit 1`);

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({
    ownerUrl: t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner"),
    tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)),
    withLocalDomains: true,
  });
  tenantId = (await resolveTenant(t.app.db, "app.demo.localhost"))!.tenantId;
  me = await person("Dana Doe", "consultant");
  mate = await person("Tia Teammate", "consultant");
  boss = await person("Bo Boss", "bcba");
  billing = await person("Bill Billing", "billing");
  outsider = await person("Oz Outsider", "consultant");
  const centerId = (await json<{ items: RegionalCenterSummary[] }>(send("/settings/regional-centers"))).items[0]!.id;
  const service = (await json<RegionalCenterDetail>(send(`/settings/regional-centers/${centerId}`))).services[0]!.id;
  const client = async (firstName: string, lastName: string, number: string) => {
    const id = (await json<ClientDetail>(send("/clients", "POST", { firstName, lastName, dob: "2001-03-03", regionalCenterId: centerId, services: ["consulting"] }))).id;
    await send(`/clients/${id}/authorizations`, "POST", { vendorServiceId: service, number, startDate: day(-90), endDate: day(60), unitsAuthorized: 80 });
    await run(sql`update app.clients set bcba_id = ${boss} where id = ${id}`);
    for (const staffId of [me, mate]) await run(sql`insert into app.client_team (client_id, staff_id, role) values (${id}, ${staffId}, 'consultant')`);
    return id;
  };
  ana = await client("Ana", "Fixture", "55500301");
  newcomer = await client("Nia", "Newcomer", "55500302");
  maple = (await json<FacilityList>(send("/settings/facilities", "POST", { name: "Maple Day Program", type: "day_program", addressLine: "1 Fake Lane", city: "Fresno", zip: "93701" }))).items.find((f) => f.name === "Maple Day Program")!.id;
  await run(sql`update app.clients set facility_id = ${maple}, address_line = '2 Fake Street', city = 'Clovis', coordinator_name = 'Cora Coordinator', coordinator_phone = '559-555-0100' where id = ${ana}`);
  template = (await run<{ id: string }>(sql`insert into app.note_templates (service, name, version, fields)
    select 'consulting', 'Test note', coalesce(max(version), 0) + 1, ${JSON.stringify([{ key: "what", label: "What happened", kind: "long_text", required: true }])}::jsonb
    from app.note_templates where service = 'consulting' returning id`))[0]!.id;

  await addVisit("mate", mate, -30, "approved");
  await addNote("mate", mate, "Ana asked for a break.");
  await addVisit("mateDraft", mate, -26, "in_progress");
  await addNote("mateDraft", mate, "Half a thought", false);
  await addVisit("back", me, -54, "sent_back");
  await addNote("back", me, "Ana waited.");
  await run(sql`insert into app.approvals (visit_id, decision, comment, decided_by) values (${visit.back!}, 'sent_back', 'Say how long.', ${boss})`);
  await addVisit("owed", me, -80, "in_progress");
  await addVisit("mateNext", mate, 30, "scheduled");
  await addVisit("next", me, 50, "scheduled");
  await addVisit("first", me, 50, "scheduled", newcomer);

  goal = (await run<{ id: string }>(sql`insert into app.goals (client_id, name, measure, method, service, target, direction, met_after)
    values (${ana}, 'Asks for a break', 'Uses the card', 'trials', 'consulting', 80, 'at_least', 3) returning id`))[0]!.id;
  await run(sql`insert into app.goals (client_id, name, measure, method, service, target, direction, met_after, status)
    values (${ana}, 'Paused goal', 'Nothing', 'count', 'consulting', 2, 'at_most', 3, 'paused')`);
  await run(sql`insert into app.visit_goal_data (visit_id, goal_id, count, seconds, correct, incorrect) values (${visit.mate!}, ${goal}, 0, 0, 3, 2)`);
  await addPlan("fbs", "Support plan", 1, "final", [{ title: "Show the day", do: "Use the cards", say: "" }]);
  await addPlan("crisis", "Crisis plan", 2, "final", [{ title: "Give space", do: "Step back", say: "" }, { title: " ", do: "", say: "" }]);
  await addPlan("fbs", "Support plan", 2, "draft", []);
  await run(sql`insert into app.client_diagnoses (client_id, name, code) values (${ana}, 'Autistic disorder', 'F84.0')`);
}, 120_000);

afterAll(async () => {
  await t?.drop();
});

describe("VISIT-23 one individual's page in the consultant app", () => {
  it("VISIT-23 D-161 the overview holds the next visit, who to call, the header's facts and the tabs' numbers", async () => {
    const k = await read<MyClient>("");
    expect(k).toMatchObject({
      client: { firstName: "Ana" },
      facility: { name: "Maple Day Program", type: "day_program", addressLine: "1 Fake Lane" },
      home: { addressLine: "2 Fake Street", city: "Clovis" },
      bcba: { name: "Bo Boss" },
      coordinator: { name: "Cora Coordinator", phone: "559-555-0100" },
      next: { visit: { id: visit.next }, facility: null, first: false },
      language: "en",
      // The reader's own two finished visits; the team's two notes; the goal that is not paused; both plans and the new version.
      counts: { serviceLogs: 2, notes: 2, goals: 1, plans: 3, incidents: 0 },
    });
    expect(k.center).toBeTruthy();
    const age = new Date().getUTCFullYear() - 2001;
    expect([age - 1, age]).toContain(k.age);
    expect(k.crisisPlanId).not.toBeNull();
    expect(k.units[0]).toMatchObject({ left: 80, authorized: 80 });
  });

  it("VISIT-23 someone nobody has visited yet says so, with nothing made up", async () => {
    expect(await read<MyClient>("", me, newcomer)).toMatchObject({ next: { visit: { id: visit.first }, first: true }, counts: { serviceLogs: 0, notes: 0, goals: 0, plans: 0, incidents: 0 }, crisisPlanId: null, facility: null });
    expect((await read<MyClientGoals>("/goals", me, newcomer)).items).toEqual([]);
    expect(await read<MyClientPlans>("/plans", me, newcomer)).toEqual({ items: [], coming: [] });
    expect(await read<MyClientVisits>("/visits", me, newcomer)).toMatchObject({ coming: [{ id: visit.first, mine: true }] });
  });

  it("VISIT-23 GOAL-04 the goals have their values from the whole team, without paused ones", async () => {
    const { items } = await read<MyClientGoals>("/goals");
    expect(items).toMatchObject([{ id: goal, name: "Asks for a break", status: "active", target: 80, reached: false, points: [{ visitId: visit.mate, value: 60, of: 5, noteId: expect.any(String) }] }]);
  });

  it("VISIT-23 the plans in use come crisis first with their steps, and a new version names the one to follow", async () => {
    const p = await read<MyClientPlans>("/plans");
    expect(p.items.map((x) => [x.title, x.version, x.steps.map((s) => s.title)])).toEqual([["Crisis plan", 2, ["Give space"]], ["Support plan", 1, ["Show the day"]]]);
    expect(p.coming).toMatchObject([{ title: "Support plan", version: 2, stage: "draft", by: "Bo Boss", inUse: 1 }]);
  });

  it("VISIT-20 D-161 the coming visits are the whole team's, with who goes and where, and nothing that is over", async () => {
    const v = await read<MyClientVisits>("/visits");
    expect(v.coming).toMatchObject([
      { id: visit.mateNext, mine: false, staff: "Tia Teammate", location: "home", serviceLogLocation: null },
      { id: visit.next, mine: true, staff: "Dana Doe" },
    ]);
    expect(JSON.stringify(v)).not.toContain(visit.owed);
  });

  it("CLIENT-05 the profile has the team without the reader", async () => {
    expect((await read<MyClientProfile>("/profile")).team.map((p) => [p.name, p.role])).toEqual([["Bo Boss", "bcba"], ["Tia Teammate", "consultant"]]);
  });

  it("VISIT-20 D-161 the notes are the whole team's submitted ones, and \"You\" keeps the reader's own, also when words are typed", async () => {
    const all = await read<TeamNotes>("/notes");
    expect(all.items.map((x) => x.visitId)).toEqual([visit.mate, visit.back]);
    expect(JSON.stringify(all)).not.toContain("Half a thought");
    const mine = await read<TeamNotes>("/notes?who=mine");
    expect(mine).toMatchObject({ total: 1, items: [{ visitId: visit.back }] });
    const find = (body: object, who = me) => send("/me/team-notes/search", "POST", { of: "client", id: ana, q: "Ana", ...body }, who);
    expect((await json<TeamNotes>(find({}))).total).toBe(2);
    expect((await json<TeamNotes>(find({ who: "mine" }))).items.map((x) => x.visitId)).toEqual([visit.back]);
    expect((await find({}, outsider)).status).toBe(404);
  });

  it("VISIT-19 D-161 the service logs of a record, and what is owed there, are only the reader's own", async () => {
    const about = (path: string, who: string) => json<MyServiceLogs & ServiceLogAttention>(send(`${path}?client=${ana}`, "GET", undefined, who));
    expect((await about("/me/service-logs", me)).items.map((x) => x.visit.id).toSorted()).toEqual([visit.back, visit.owed].toSorted());
    expect((await about("/me/service-logs", mate)).items.map((x) => x.visit.id)).not.toContain(visit.back);
    expect((await about("/me/service-logs", outsider)).items).toEqual([]);
    const owed = JSON.stringify(await about("/me/service-logs/attention", me));
    expect(owed).toContain(visit.back);
    expect(JSON.stringify(await json(send(`/me/service-logs/attention?client=${newcomer}`, "GET", undefined, me)))).not.toContain(visit.back);
    expect(JSON.stringify(await about("/me/service-logs/attention", outsider))).not.toContain(visit.back);
  });

  it("VISIT-18 D-161 a place gives the reader's own last and next visit with each of their individuals, never a teammate's", async () => {
    const at = async (who: string) => (await json<MyPartner>(send(`/me/places/partners/${maple}`, "GET", undefined, who))).clients.mine[0]!;
    const [mine, theirs] = [await at(me), await at(mate)];
    expect(mine).toMatchObject({ id: ana, nextVisit: { day: expect.any(String) } });
    expect(mine.nextVisit).not.toEqual(theirs.nextVisit);
    expect(mine.lastVisit).not.toBeNull();
    expect(mine.lastVisit).not.toEqual(theirs.lastVisit);
    expect((await send(`/me/places/partners/${maple}`, "GET", undefined, outsider)).status).toBe(404);
  });

  it("VISIT-15 CLIENT-09 the profile has the age and the diagnoses, and no birth date", async () => {
    const p = await read<MyClientProfile>("/profile");
    const age = new Date().getUTCFullYear() - 2001;
    expect([age - 1, age]).toContain(p.age);
    expect(p).toMatchObject({ lastName: "Fixture", diagnoses: [{ name: "Autistic disorder", code: "F84.0" }], center: { open: true }, facilityOpen: true });
  });

  it("VISIT-15 no tab sends a birth date or an authorization number", async () => {
    for (const tab of ["", "/goals", "/plans", "/visits", "/profile"]) {
      const text = JSON.stringify(await read(tab));
      expect(text, tab).not.toMatch(/2001-03-03|"dob"|55500301/);
    }
  });

  it("VISIT-23 TEN-02 nobody opens the page of a person they do not work with", async () => {
    for (const tab of ["", "/goals", "/plans", "/visits", "/profile"]) expect((await send(`/me/clients/${ana}${tab}`, "GET", undefined, outsider)).status, tab).toBe(404);
    for (const tab of ["", "/goals", "/plans", "/visits", "/profile"]) expect((await send(`/me/clients/${ana}${tab}`)).status, tab).toBe(401);
  });

  it("D-89 VISIT-20 billing gets no goals, plans, notes or diagnoses, even with the person on their list", async () => {
    await run(sql`insert into app.client_team (client_id, staff_id, role) values (${ana}, ${billing}, 'consultant')`);
    for (const tab of ["/goals", "/plans"]) expect((await send(`/me/clients/${ana}${tab}`, "GET", undefined, billing)).status, tab).toBe(403);
    expect(await read<MyClient>("", billing)).toMatchObject({ crisisPlanId: null, counts: { notes: null, goals: null, plans: null } });
    expect((await send(`/me/clients/${ana}/notes`, "GET", undefined, billing)).status).toBe(403);
    expect((await read<MyClientProfile>("/profile", billing)).diagnoses).toBeNull();
  });
});
