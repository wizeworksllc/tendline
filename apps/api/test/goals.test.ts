// GOAL-01 to GOAL-05 (D-72): a client's goals, the data a consultant takes for
// them during a visit, each visit's value, the chart's data and the export.
// Synthetic people only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import type { ClientDetail, ClientGoals, GoalDetail, MyVisit, RegionalCenterDetail, RegionalCenterSummary, StaffDetail, VisitDetail, VisitGoals } from "@tendline/contracts";
import { createApp } from "../src/app.ts";

let t: TestDatabase;
const host = "app.demo.localhost";
const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true });
const call = (path: string, init?: RequestInit, on = host) =>
  app().request(`http://x/api/v1${path}`, { ...init, headers: { host: on, "content-type": "application/json", ...init?.headers } });
const send = (path: string, method: string, body?: object, headers: Record<string, string> = {}) =>
  call(path, { method, headers, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
const get = async <T>(path: string, headers: Record<string, string> = {}) => (await call(path, { headers })).json() as Promise<T>;
const message = async (res: Response) => ((await res.json()) as { error: { message: string } }).error.message;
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
  bcba = await person("Goal Bcba", ["bcba"]);
  consultant = await person("Goal Consultant", ["consultant"]);
  other = await person("Goal Other", ["consultant"]);
  billing = await person("Goal Billing", ["billing"]);
  const client = (await (await send("/clients", "POST", { firstName: "Meta", lastName: "Fixture", dob: "2013-04-04", regionalCenterId: bay.id, services: [service], uci: "7700001", bcbaId: bcba })).json()) as ClientDetail;
  clientId = client.id;
  const withAuth = (await (await send(`/clients/${clientId}/authorizations`, "POST", { vendorServiceId: svc.id, number: "77700011", startDate: inDays(-200), endDate: inDays(30), unitsAuthorized: 800 })).json()) as ClientDetail;
  authorizationId = withAuth.authorizations[0]!.id;
}, 120_000);

afterAll(async () => {
  await t?.drop();
});

describe("GOAL-01 a client's goals (D-72)", () => {
  it("GOAL-01 lets the client's BCBA add a goal with its first change, and checks what is typed", async () => {
    const res = await send(`/clients/${clientId}/goals`, "POST", { ...goal, service }, as(bcba));
    expect(res.status).toBe(201);
    const list = (await res.json()) as ClientGoals;
    expect(list.items).toHaveLength(1);
    expect(list.items[0]).toMatchObject({ name: goal.name, method: "count", target: 4, status: "active", points: 0, last: null, reached: false });
    const detail = await get<GoalDetail>(`/goals/${list.items[0]!.id}`, as(bcba));
    expect(detail.changes.map((c) => [c.kind, c.target, c.by])).toEqual([["added", 4, "Goal Bcba"]]);

    expect(await message(await send(`/clients/${clientId}/goals`, "POST", { ...goal, service, method: "trials", target: 120 }, as(bcba)))).toMatch(/percent target is at most 100/);
    expect(await message(await send(`/clients/${clientId}/goals`, "POST", { ...goal, service, metAfter: 0 }, as(bcba)))).toMatch(/Met after/);
    expect(await message(await send(`/clients/${clientId}/goals`, "POST", { ...goal, service, target: 2.25 }, as(bcba)))).toMatch(/one decimal/);
  });

  it("GOAL-01 lets a consultant read the goals of their own clients but not write them; billing reads none", async () => {
    await visit(-3, "submitted");
    expect((await get<ClientGoals>(`/clients/${clientId}/goals`, as(consultant))).items).toHaveLength(1);
    expect((await send(`/clients/${clientId}/goals`, "POST", { ...goal, service }, as(consultant))).status).toBe(403);
    expect((await call(`/clients/${clientId}/goals`, { headers: as(billing) })).status).toBe(403);
    // A consultant with no visit or team place with the client sees none: client scope (0031).
    expect((await call(`/clients/${clientId}/goals`, { headers: as(other) })).status).toBe(404);
    // Another agency's address finds nothing.
    expect((await call(`/clients/${clientId}/goals`, {}, "app.tk.localhost")).status).toBe(404);
  });
});

describe("GOAL-02 GOAL-03 data during a visit, and each visit's value", () => {
  it("GOAL-02 shows the active goals of the visit's service to the consultant, and saves what is taken", async () => {
    const trials = ((await (await send(`/clients/${clientId}/goals`, "POST", { ...goal, service, name: "Follows directions", method: "trials", target: 80, metAfter: 2 }, as(bcba))).json()) as ClientGoals).items.find((g) => g.method === "trials")!;
    const count = (await get<ClientGoals>(`/clients/${clientId}/goals`)).items.find((g) => g.method === "count")!;
    const otherService = service === "fbs" ? "consulting" : "fbs";
    const elsewhere = ((await (await send(`/clients/${clientId}/goals`, "POST", { ...goal, name: "Elsewhere", service: otherService }, as(bcba))).json()) as ClientGoals).items.find((g) => g.name === "Elsewhere")!;

    const scheduled = (await (await send("/visits", "POST", { clientId, authorizationId, staffId: consultant, day: inDays(2), start: "05:00", end: "05:30", location: "home" })).json()) as VisitDetail;
    expect(await message(await putGoals(scheduled.id, []))).toMatch(/Check in/);

    const id = await visit(-2);
    const mine = (await (await call(`/me/visits/${id}`, { headers: as(consultant) })).json()) as MyVisit;
    expect(mine.goals.map((g) => g.goal.id).sort()).toEqual([count.id, trials.id].sort());
    expect(mine.goals.every((g) => !g.taken)).toBe(true);

    const saved = (await (await putGoals(id, [{ goalId: count.id, count: 5 }, { goalId: trials.id, correct: 8, incorrect: 2 }])).json()) as VisitGoals;
    expect(saved.items.find((g) => g.goal.id === count.id)).toMatchObject({ taken: true, data: { count: 5 } });
    // A repeat from the outbox is the same write.
    await putGoals(id, [{ goalId: count.id, count: 5 }, { goalId: trials.id, correct: 8, incorrect: 2 }]);
    const [rows] = await withTenant(t.app.db, { tenantId }, (tx) => tx.execute<{ n: number }>(sql`select count(*)::int as n from app.visit_goal_data where visit_id = ${id}`));
    expect(rows!.n).toBe(2);

    expect(await message(await putGoals(id, [{ goalId: elsewhere.id, count: 1 }]))).toMatch(/not an active goal of this visit's service/);
    // Another consultant does not see the visit at all (client scope).
    expect((await putGoals(id, [{ goalId: count.id, count: 1 }], other)).status).toBe(404);
    expect(await message(await putGoals(id, [{ goalId: count.id, count: -1 }]))).toMatch(/whole number/);

    // The audit row says data was taken, never which goal or what number.
    const [entry] = await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute<{ detail: Record<string, unknown> }>(sql`select detail from app.audit_events where entity_id = ${id} and detail ? 'goals' order by at desc limit 1`),
    );
    expect(entry!.detail).toEqual({ goals: 2 });

    // Once the note is signed the data is locked.
    await withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`update app.visits set status = 'submitted' where id = ${id}`));
    expect(await message(await putGoals(id, [{ goalId: count.id, count: 6 }]))).toMatch(/locked/);
    // Another agency's address finds nothing.
    expect((await putGoals(id, [], consultant, "app.tk.localhost")).status).not.toBe(200);
  });

  it("GOAL-03 works out each visit's value and marks a goal reached after its visits in a row at the target", async () => {
    const list = await get<ClientGoals>(`/clients/${clientId}/goals`);
    const count = list.items.find((g) => g.method === "count" && g.name === goal.name)!;
    const trials = list.items.find((g) => g.method === "trials")!;
    expect(list.items.find((g) => g.id === trials.id)!.last).toMatchObject({ value: 80, of: 10 });
    expect(count.last).toMatchObject({ value: 5, of: null });
    // One visit at the target is not two in a row.
    expect(count.reached).toBe(false);

    const id = await visit(-1);
    await putGoals(id, [{ goalId: count.id, count: 4 }]);
    const after = await get<ClientGoals>(`/clients/${clientId}/goals`);
    expect(after.items.find((g) => g.id === count.id)).toMatchObject({ points: 2, reached: true });
    // Trials needs two visits too: this visit took none for it.
    expect(after.items.find((g) => g.id === trials.id)).toMatchObject({ points: 1, reached: false });

    // A rate is times an hour of the visit: 3 in 45 minutes is 4 an hour.
    const rate = ((await (await send(`/clients/${clientId}/goals`, "POST", { ...goal, service, name: "Hitting", method: "rate", target: 1, direction: "at_most" }, as(bcba))).json()) as ClientGoals).items.find((g) => g.method === "rate")!;
    const v2 = await visit(0);
    await putGoals(v2, [{ goalId: rate.id, count: 3 }]);
    expect((await get<ClientGoals>(`/clients/${clientId}/goals`)).items.find((g) => g.id === rate.id)!.last).toMatchObject({ value: 4, of: 45 });
  });
});

describe("GOAL-02 VISIT-06 goal data from the outbox", () => {
  it("GOAL-02 VISIT-06 saves goal data the phone kept while it had no signal, and a second send changes nothing", async () => {
    const count = (await get<ClientGoals>(`/clients/${clientId}/goals`)).items.find((g) => g.name === goal.name)!;
    const id = await visit(0);
    const now = new Date().toISOString();
    const batch = { deviceNow: now, items: [{ id: crypto.randomUUID(), kind: "goals", visitId: id, at: now, body: { items: [{ goalId: count.id, count: 3 }] } }] };
    const sync = () => call("/sync/batch", { method: "POST", body: JSON.stringify(batch), headers: as(consultant) });
    expect(((await (await sync()).json()) as { results: { status: string }[] }).results.map((r) => r.status)).toEqual(["sent"]);
    expect(((await (await sync()).json()) as { results: { status: string }[] }).results.map((r) => r.status)).toEqual(["sent"]);
    const mine = (await (await call(`/me/visits/${id}`, { headers: as(consultant) })).json()) as MyVisit;
    expect(mine.goals.find((g) => g.goal.id === count.id)).toMatchObject({ taken: true, data: { count: 3 } });
  });
});

describe("GOAL-04 the chart's data", () => {
  it("GOAL-04 marks a new target and status changes, keeps the method once there is data, and narrows the period", async () => {
    const count = (await get<ClientGoals>(`/clients/${clientId}/goals`)).items.find((g) => g.name === goal.name)!;
    // An old visit, outside a 3-month period.
    const old = await visit(-120);
    await withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`insert into app.visit_goal_data (visit_id, goal_id, count) values (${old}, ${count.id}, 1)`));

    const edited = await send(`/goals/${count.id}`, "PATCH", { ...goal, service, target: 6 }, as(bcba));
    expect(edited.status).toBe(200);
    expect(await message(await send(`/goals/${count.id}`, "PATCH", { ...goal, service, method: "duration" }, as(bcba)))).toMatch(/method stays/);
    await send(`/goals/${count.id}/status`, "POST", { status: "paused" }, as(bcba));

    const three = await get<GoalDetail>(`/goals/${count.id}?months=3`, as(bcba));
    expect(three.months).toBe(3);
    expect(three.points.map((p) => p.visitId)).not.toContain(old);
    expect(three.hasData).toBe(true);
    expect(three.changes.map((c) => c.kind)).toEqual(["added", "target", "paused"]);
    expect(three.changes[1]!.target).toBe(6);
    const all = await get<GoalDetail>(`/goals/${count.id}?months=0`, as(bcba));
    expect(all.points.map((p) => p.visitId)).toContain(old);
    expect(all.from).toBeNull();

    // A paused goal takes no data in a new visit.
    const id = await visit(0);
    const mine = (await (await call(`/me/visits/${id}`, { headers: as(consultant) })).json()) as MyVisit;
    expect(mine.goals.map((g) => g.goal.id)).not.toContain(count.id);
    await send(`/goals/${count.id}/status`, "POST", { status: "active" }, as(bcba));
    expect((await get<GoalDetail>(`/goals/${count.id}`, as(bcba))).changes.at(-1)!.kind).toBe("resumed");
  });
});

describe("GOAL-05 export", () => {
  it("GOAL-05 exports the chosen goals as a spreadsheet and a PDF named for the dates, never the client, and audits it", async () => {
    const list = await get<ClientGoals>(`/clients/${clientId}/goals`);
    const count = list.items.find((g) => g.name === goal.name)!;
    const res = await call(`/clients/${clientId}/goals/csv?goals=${count.id}&from=${inDays(-30)}&to=${today}`, { headers: as(bcba) });
    expect(res.status).toBe(200);
    const disposition = res.headers.get("content-disposition")!;
    expect(disposition).toBe(`attachment; filename="goals-${inDays(-30)}-to-${today}.csv"`);
    const text = await res.text();
    expect(text).toContain('"Asks for a break"');
    expect(text).not.toContain("Follows directions");
    expect(text).not.toContain("Fixture");

    const pdf = await call(`/clients/${clientId}/goals/pdf?lang=es`, { headers: as(bcba) });
    expect(pdf.status).toBe(200);
    expect(pdf.headers.get("content-type")).toBe("application/pdf");
    expect(pdf.headers.get("content-disposition")).not.toMatch(/Meta|Fixture/);
    const bytes = new Uint8Array(await pdf.arrayBuffer());
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe("%PDF-");

    const exports = await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute<{ detail: { format: string } }>(sql`select detail from app.audit_events where entity = 'goal' and action = 'export' and client_id = ${clientId} order by at`),
    );
    expect(exports.map((e) => e.detail.format)).toEqual(["csv", "pdf"]);
    // A consultant exports the goals of their own clients; another agency finds nothing.
    expect((await call(`/clients/${clientId}/goals/csv`, { headers: as(consultant) })).status).toBe(200);
    expect((await call(`/clients/${clientId}/goals/pdf`, {}, "app.tk.localhost")).status).toBe(404);
  });
});
