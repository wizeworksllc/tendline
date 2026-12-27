// TIME-01 TIME-03 EXP-02 EXP-05 (D-103): the office's Time and mileage. The
// week of everyone whose time the reader approves, one person's week, one
// entry with the rest of the day, approving several at once, and a month of
// mileage with the changes still to check. Synthetic people only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { sql, type SQL } from "drizzle-orm";
import { importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import type {
  ClientDetail,
  MyTime,
  MyTimeOff,
  PersonTime,
  PersonTravel,
  PersonWeek,
  RegionalCenterDetail,
  RegionalCenterSummary,
  StaffDetail,
  TeamTravel,
  TeamWeek,
  TimeEntry,
  TimeEntryView,
  TimeKind,
  TimeReview,
} from "@tendline/contracts";
import { createApp } from "../src/app.ts";

let t: TestDatabase;
const host = "app.demo.localhost";
const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true });
const call = (path: string, init?: RequestInit) =>
  app().request(`http://x/api/v1${path}`, { ...init, headers: { host, "content-type": "application/json", "x-time-zone": "America/Los_Angeles", ...init?.headers } });
const send = (path: string, method: string, body?: object, as?: string) =>
  call(path, { method, headers: as ? { "x-tendline-dev-staff": as } : {}, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
const get = async <T>(path: string, as?: string) => (await call(path, { headers: as ? { "x-tendline-dev-staff": as } : {} })).json() as Promise<T>;
const status = async (path: string, as: string) => (await call(path, { headers: { "x-tendline-dev-staff": as } })).status;
const run = <T extends Record<string, unknown>>(q: SQL) => withTenant(t.app.db, { tenantId }, (tx) => tx.execute<T>(q));

const agencyToday = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
const plus = (day: string, n: number) => {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const mondayOf = (day: string) => plus(day, -((new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7));
// Last week, so every day of it is done whatever today is.
const monday = plus(mondayOf(agencyToday()), -7);
const at = (day: string, time: string) => sql`(${day}::date + ${time}::time) at time zone 'America/Los_Angeles'`;

let tenantId: string;
let ana: string; // consultant on Bea's team
let bea: string; // BCBA
let cruz: string; // consultant on nobody's team
let ops: string; // operations
let planning: TimeKind;
let clientId: string;
let authId: string;
let visitId: string;

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({
    ownerUrl: t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner"),
    tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)),
    withLocalDomains: true,
  });
  tenantId = (await resolveTenant(t.app.db, host))!.tenantId;
  const person = async (name: string, email: string, roles: string[], title: string) =>
    ((await (await send("/staff", "POST", { name, email, roles, title, region: "North", languages: ["en"] })).json()) as StaffDetail).id;
  bea = await person("Beatriz Okonkwo", "beatriz.okonkwo@demo.example.test", ["bcba"], "BCBA");
  ana = await person("Anaïs Villaseñor", "anais.villasenor@demo.example.test", ["consultant"], "Consultant");
  cruz = await person("Cruz Lindqvist", "cruz.lindqvist@demo.example.test", ["consultant"], "Consultant");
  ops = await person("Odalys Brandt", "odalys.brandt@demo.example.test", ["operations"], "Operations");
  expect((await send(`/staff/${ana}`, "PATCH", { supervisorId: bea })).status).toBe(200);
  const centers = (await get<{ items: RegionalCenterSummary[] }>("/settings/regional-centers")).items;
  const center = await get<RegionalCenterDetail>(`/settings/regional-centers/${centers[0]!.id}`);
  const fbs = center.services.find((s) => s.kind === "fbs")!;
  clientId = ((await (
    await send("/clients", "POST", { firstName: "Itzel", lastName: "Marchetti", dob: "2012-05-09", regionalCenterId: center.id, services: ["fbs"], uci: "7320002" })
  ).json()) as ClientDetail).id;
  authId = ((await (
    await send(`/clients/${clientId}/authorizations`, "POST", { vendorServiceId: fbs.id, number: "TEAM-1", startDate: plus(monday, -60), endDate: plus(monday, 200), unitsAuthorized: 2000 })
  ).json()) as ClientDetail).authorizations.find((a) => a.number === "TEAM-1")!.id;
  planning = (await get<MyTime>("/me/time", ana)).kinds.find((k) => k.code === "program_planning")!;
  // Ana's Tuesday: a visit from 09:05 to 10:35, checked out with changed miles, waiting for its review.
  const tue = plus(monday, 1);
  visitId = (await run<{ id: string }>(sql`
    insert into app.visits (tenant_id, client_id, staff_id, authorization_id, scheduled_start, scheduled_end, check_in_at, check_out_at, status, flags)
    values (${tenantId}, ${clientId}, ${ana}, ${authId}, ${at(tue, "09:00")}, ${at(tue, "11:00")}, ${at(tue, "09:05")}, ${at(tue, "10:35")}, 'submitted',
      '[{"code":"MILEAGE_EDITED","workedOutMiles":10,"claimedMiles":14.5}]'::jsonb) returning id`))[0]!.id;
  await run(sql`insert into app.mileage_rates (rate_mills, effective_from) values (700, '2020-01-01') on conflict do nothing`);
  await run(sql`insert into app.trips (visit_id, from_kind, claimed_miles, calculated_miles, rate_mills, edit_reason) values (${visitId}, 'none', 14.5, 10, 700, 'Road closed on Main')`);
  await run(sql`insert into app.visit_expenses (visit_id, category, amount_cents, note) values (${visitId}, 'parking', 650, 'Garage')`);
});
afterAll(async () => {
  await t?.drop();
});

const log = async (as: string, day: string, start: string, end: string) =>
  (await (await send("/me/time", "POST", { kindId: planning.id, day, start, end, note: "Plan" }, as)).json()) as TimeEntry;

describe("The office's Time and mileage (D-103)", () => {
  it("TIME-01 TIME-03 gives the week of everyone whose time the reader approves, day by day", async () => {
    // Ana: an hour of planning on Tuesday afternoon; one sent back on Wednesday. Cruz: Thursday morning.
    const tue = plus(monday, 1);
    await log(ana, tue, "13:00", "14:00");
    const wed = await log(ana, plus(monday, 2), "13:00", "13:30");
    expect((await send(`/time/${wed.id}/send-back`, "POST", { note: "Which plan?" }, bea)).status).toBe(200);
    await log(cruz, plus(monday, 3), "08:00", "09:15");
    // Approved time off for all of Cruz's Friday reads "Off".
    const kinds = (await get<MyTimeOff>("/me/time-off", cruz)).kinds;
    await run(sql`insert into app.time_off (tenant_id, staff_id, kind_id, first_day, last_day, status, decided_by, decided_at) values (${tenantId}, ${cruz}, ${kinds[0]!.id}, ${plus(monday, 4)}, ${plus(monday, 4)}, 'approved', ${ops}, now())`);

    const office = await get<TeamWeek>(`/time/team?week=${plus(monday, 3)}`, ops);
    expect(office.monday).toBe(monday);
    expect(office.people.map((p) => p.id)).toEqual([ana, cruz]);
    const a = office.people[0]!;
    expect(a).toMatchObject({ name: "Anaïs Villaseñor", supervisor: { id: bea, name: "Beatriz Okonkwo" }, visitMinutes: 90, otherMinutes: 60, waiting: 1, sentBack: 1 });
    // Time sent back is left out of the hours until it is fixed.
    expect(a.days.map((d) => d.minutes)).toEqual([0, 150, 0, 0, 0, 0, 0]);
    const c = office.people[1]!;
    expect(c.days[3]).toEqual({ minutes: 75, off: false });
    expect(c.days[4]).toEqual({ minutes: 0, off: true });
    expect(c.supervisor).toBeNull();
    expect(office.teams).toEqual([{ id: bea, name: "Beatriz Okonkwo" }]);
    // One team only.
    expect((await get<TeamWeek>(`/time/team?week=${monday}&team=${bea}`, ops)).people.map((p) => p.id)).toEqual([ana]);
    // A BCBA sees their own team; a consultant can't open it.
    expect((await get<TeamWeek>(`/time/team?week=${monday}`, bea)).people.map((p) => p.id)).toEqual([ana]);
    expect(await status("/time/team", ana)).toBe(403);
    // The week stays between a year back and this week.
    expect((await get<TeamWeek>("/time/team?week=2001-01-01", ops)).monday).toBe(office.first);
    expect((await get<TeamWeek>("/time/team?week=nope", ops)).monday).toBe(office.current);
  });

  it("TIME-01 opens one person's week, only for someone whose time the reader approves", async () => {
    const week = await get<PersonWeek>(`/time/people/${ana}?week=${monday}`, bea);
    expect(week.person).toMatchObject({ id: ana, supervisor: { id: bea } });
    expect(week.week.visits.map((v) => v.id)).toEqual([visitId]);
    expect(await status(`/time/people/${cruz}`, bea)).toBe(404);
    // Nobody opens their own here.
    expect(await status(`/time/people/${ops}`, ops)).toBe(404);
  });

  it("TIME-01 TIME-03 D-161 lists a person's days for their record, only for someone whose time the reader approves", async () => {
    const { items } = await get<PersonTime>(`/time/people/${ana}/days`, bea);
    const tue = plus(monday, 1);
    expect(items.map((x) => [x.kind, x.day, x.minutes])).toEqual([["entry", plus(monday, 2), 30], ["entry", tue, 60], ["visits", tue, 90]]);
    expect(items[2]).toMatchObject({ visits: 1, sessions: 0, todo: 0, review: 1 });
    expect(items[0]).toMatchObject({ entry: { status: "sent_back" } });
    expect(await status(`/time/people/${cruz}/days`, bea)).toBe(404);
    expect(await status(`/time/people/${ana}/days`, ana)).toBe(403);
    // Nobody opens their own here.
    expect(await status(`/time/people/${ops}/days`, ops)).toBe(404);
  });

  it("TIME-03 opens an entry with the rest of that person's day", async () => {
    const waiting = (await get<TimeReview>("/time?view=waiting", bea)).items;
    const entry = waiting.find((e) => e.day === plus(monday, 1))!;
    const view = await get<TimeEntryView>(`/time/${entry.id}`, bea);
    expect(view.entry.id).toBe(entry.id);
    expect(view.supervisor).toEqual({ id: bea, name: "Beatriz Okonkwo" });
    expect(view.visits.map((v) => [v.id, v.start, v.end])).toEqual([[visitId, "09:05", "10:35"]]);
    expect(view.entries.map((e) => e.id)).toEqual([entry.id]);
    // Out of scope reads as missing.
    const cruzEntry = (await get<TimeReview>("/time?view=waiting", ops)).items.find((e) => e.staff.id === cruz)!;
    expect(await status(`/time/${cruzEntry.id}`, bea)).toBe(404);
  });

  it("TIME-03 approves several entries with one press, leaving those not the reader's to approve", async () => {
    const own = await log(ops, plus(monday, 2), "07:00", "08:00");
    const waiting = (await get<TimeReview>("/time?view=waiting", ops)).items;
    expect(waiting.map((e) => e.id)).not.toContain(own.id);
    // D-159: with a size the list comes in pages and in the order asked for.
    const paged = await get<TimeReview>("/time?view=waiting&size=10&sort=-length", ops);
    expect([paged.page, paged.total]).toEqual([1, waiting.length]);
    expect(paged.items.map((e) => e.minutes)).toEqual([...paged.items.map((e) => e.minutes)].sort((a, b) => b - a));
    const ids = [...waiting.map((e) => e.id), own.id];
    expect((await send("/time/approve", "POST", { ids: [] }, ops)).status).toBe(400);
    expect((await send("/time/approve", "POST", { ids: ["not-an-id"] }, ops)).status).toBe(400);
    expect((await send("/time/approve", "POST", { ids }, ana)).status).toBe(403);
    const res = await send("/time/approve", "POST", { ids }, ops);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ approved: waiting.length, asked: ids.length });
    expect((await get<TimeReview>("/time?view=waiting", ops)).items).toEqual([]);
    const [mine] = (await get<MyTime>("/me/time", ops)).items;
    expect(mine!.status).toBe("submitted");
    // Nothing left to approve.
    expect((await send("/time/approve", "POST", { ids }, ops)).status).toBe(400);
  });

  it("EXP-02 EXP-05 adds up a month of everyone's mileage, with changes still to check and who has no start place", async () => {
    const month = (await run<{ month: string }>(sql`select to_char(scheduled_start at time zone 'America/Los_Angeles', 'YYYY-MM') as month from app.visits where id = ${visitId}`))[0]!.month;
    const team = await get<TeamTravel>(`/travel/team?month=${month}`, ops);
    expect(team.month).toBe(month);
    expect(team.rateMills).toBe(700);
    expect(team.rateSince).toBe("2020-01-01");
    expect(team.people).toEqual([
      { id: ana, name: "Anaïs Villaseñor", roles: ["consultant"], trips: 1, miles: 14.5, mileageCents: 1015, expensesCents: 650, toCheck: 1, noStart: true },
    ]);
    expect(team.totals).toEqual({ trips: 1, miles: 14.5, mileageCents: 1015, expensesCents: 650 });
    expect((await get<TeamTravel>(`/travel/team?month=${month}`, bea)).people.map((p) => p.id)).toEqual([ana]);
    expect(await status("/travel/team", ana)).toBe(403);

    const one = await get<PersonTravel>(`/travel/people/${ana}?month=${month}`, ops);
    expect(one.person).toMatchObject({ id: ana, noStart: true });
    expect(one.flagPercent).toBe(10);
    expect(one.items).toMatchObject([{ id: visitId, miles: 14.5, mileageCents: 1015, edit: { workedOutMiles: 10, reason: "Road closed on Main", toCheck: true } }]);
    expect(await status(`/travel/people/${cruz}?month=${month}`, bea)).toBe(404);
    // Once the visit's review passes it, nothing is left to check.
    await run(sql`update app.visits set status = 'approved' where id = ${visitId}`);
    expect((await get<TeamTravel>(`/travel/team?month=${month}`, ops)).people[0]!.toCheck).toBe(0);
    const count = (await run<{ count: number }>(sql`select count(*)::int as count from app.audit_events where detail->>'list' = 'staff_travel'`))[0]!.count;
    expect(count).toBeGreaterThan(0);
  });
});
