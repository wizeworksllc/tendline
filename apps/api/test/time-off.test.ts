// PTO-01 to PTO-05 (D-74, D-112): time off. Staff ask for it, a supervisor
// approves or declines it, approved time off affects booking and shows on the
// calendar, and approved paid time off goes to payroll. Synthetic people only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import type {
  ClientDetail,
  CompanyCalendar,
  MyTimeOff,
  PayPeriodDetail,
  PayrollOverview,
  RegionalCenterDetail,
  RegionalCenterSummary,
  StaffDetail,
  TimeOff,
  TimeOffCalendar,
  TimeOffKind,
  TimeOffReview,
  VisitSeriesResult,
  VisitWeek,
  WhoIsOff,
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
const message = async (res: Response) => ((await res.json()) as { error: { message: string } }).error.message;

const agencyToday = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
const plus = (day: string, n: number) => {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const isoDow = (day: string) => ((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;
/** The Monday at least two weeks out, so every test day is ahead. */
const monday = (() => {
  const d = plus(agencyToday(), 14);
  return plus(d, (8 - isoDow(d)) % 7);
})();
/** The Monday of the week before last, for paid days already past. */
const pastMonday = (() => {
  const d = plus(agencyToday(), -14);
  return plus(d, -(isoDow(d) - 1));
})();

let tenantId: string;
let ana: string; // consultant on Bea's team
let bea: string; // BCBA
let cruz: string; // consultant on nobody's team
let ops: string; // operations
let clientId: string;
let authId: string;
let kinds: TimeOffKind[];
const kind = (code: string) => kinds.find((k) => k.code === code)!;

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({
    ownerUrl: t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner"),
    tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)),
    withLocalDomains: true,
  });
  tenantId = (await resolveTenant(t.app.db, host))!.tenantId;
  await withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`delete from app.holidays`));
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
    await send("/clients", "POST", { firstName: "Itzel", lastName: "Marchetti", dob: "2012-05-09", regionalCenterId: center.id, services: ["fbs"], uci: "7330001" })
  ).json()) as ClientDetail).id;
  authId = ((await (
    await send(`/clients/${clientId}/authorizations`, "POST", { vendorServiceId: fbs.id, number: "PTO-1", startDate: plus(agencyToday(), -60), endDate: plus(agencyToday(), 200), unitsAuthorized: 4000 })
  ).json()) as ClientDetail).authorizations.find((a) => a.number === "PTO-1")!.id;
  kinds = (await get<MyTimeOff>("/me/time-off", ana)).kinds;
});
afterAll(async () => {
  await t?.drop();
});

const ask = (as: string, body: object) => send("/me/time-off", "POST", { kindId: kind("vacation").id, firstDay: monday, lastDay: plus(monday, 2), ...body }, as);
const book = (day: string, acknowledge = false) =>
  send("/visits", "POST", { clientId, authorizationId: authId, staffId: ana, day, start: "09:00", end: "10:00", location: "home", ...(acknowledge ? { acknowledge: true } : {}) });

describe("Time off (PTO-01 to PTO-05)", () => {
  it("PTO-01 gives each agency the default kinds, paid with earning codes or unpaid", async () => {
    expect(kinds.map((k) => [k.code, k.paid, k.earningCode])).toEqual([
      ["vacation", true, "PTO"],
      ["sick", true, "SICK"],
      ["personal", true, "PTO"],
      ["unpaid", false, null],
    ]);
    expect((await send("/settings/time-off-kinds", "POST", { name: "Jury duty", paid: true })).status).toBe(400);
    const made = await send("/settings/time-off-kinds", "POST", { name: "Jury duty", nameEs: "Servicio de jurado", paid: true, earningCode: "JURY" });
    expect(made.status).toBe(201);
    expect((await send("/settings/time-off-kinds", "POST", { name: "Mine", paid: false }, ana)).status).toBe(403);
    const jury = (await made.json()) as { id: string };
    expect((await send(`/settings/time-off-kinds/${jury.id}`, "PATCH", { active: false })).status).toBe(200);
    const all = (await get<{ items: { id: string; active: boolean }[] }>("/settings/time-off-kinds")).items;
    expect(all.find((k) => k.id === jury.id)!.active).toBe(false);
  });

  it("PTO-01 asks for whole days or part of one day, and refuses what does not fit", async () => {
    expect(await message(await ask(ana, { lastDay: plus(monday, -1) }))).toBe("The last day must be on or after the first day");
    expect(await message(await ask(ana, { start: "13:00", end: "17:00" }))).toBe("Part of a day is for one day: make the first and last day the same");
    expect(await message(await ask(ana, { firstDay: plus(agencyToday(), -40), lastDay: plus(agencyToday(), -40) }))).toBe("Ask within 31 days of the first day. For older time off, ask the office");
    const res = await ask(ana, { note: "Family trip" });
    expect(res.status).toBe(201);
    // Monday to Wednesday: three weekdays, 8 hours each while no weekly hours are set (D-112).
    expect((await res.json()) as TimeOff).toMatchObject({ firstDay: monday, lastDay: plus(monday, 2), part: null, status: "requested", hours: 24, paid: false, decided: null });
    const again = await ask(ana, { firstDay: plus(monday, 2), lastDay: plus(monday, 2), start: "13:00", end: "15:00" });
    expect(again.status).toBe(400);
    expect(await message(again)).toBe(`You already asked for time off on ${monday} to ${plus(monday, 2)}. Take that back first to change it`);
    const part = await ask(ana, { firstDay: plus(monday, 4), lastDay: plus(monday, 4), start: "13:00", end: "16:30" });
    expect(((await part.json()) as TimeOff)).toMatchObject({ part: { start: "13:00", end: "16:30" }, hours: 3.5 });
  });

  it("PTO-02 shows a BCBA only their team's requests; nobody decides their own", async () => {
    expect((await ask(cruz, { kindId: kind("unpaid").id })).status).toBe(201);
    const own = (await (await ask(ops, { firstDay: plus(monday, 7), lastDay: plus(monday, 7) })).json()) as TimeOff;
    const bcba = await get<TimeOffReview>("/time-off?view=waiting", bea);
    expect(new Set(bcba.items.map((r) => r.staff.id))).toEqual(new Set([ana]));
    const office = await get<TimeOffReview>("/time-off?view=waiting", ops);
    expect(new Set(office.items.map((r) => r.staff.id))).toEqual(new Set([ana, cruz]));
    // D-159: in pages, in an order, for one person, who must be in the reader's scope.
    const paged = await get<TimeOffReview>("/time-off?view=all&size=10&sort=-person", ops);
    const names = paged.items.map((r) => r.staff.name.toLowerCase());
    expect(names).toEqual([...names].sort().reverse());
    expect([paged.page, paged.total]).toEqual([1, paged.counts.all]);
    expect(paged.people.map((p) => p.id).sort()).toEqual([ana, cruz].sort());
    const one = await get<TimeOffReview>(`/time-off?view=waiting&size=10&staff=${cruz}`, ops);
    expect([one.total, one.items.length]).toEqual([1, 1]);
    expect((await get<TimeOffReview>(`/time-off?view=waiting&size=10&staff=${cruz}`, bea)).total).toBe(0);
    expect((await send(`/time-off/${own.id}/approve`, "POST", {}, ops)).status).toBe(404);
    expect((await call("/time-off", { headers: { "x-tendline-dev-staff": ana } })).status).toBe(403);
  });

  it("PTO-02 approves with a notice; declines need a reason; the asker can take a request back", async () => {
    const review = await get<TimeOffReview>("/time-off?view=waiting", bea);
    const trip = review.items.find((r) => r.firstDay === monday)!;
    const approved = await send(`/time-off/${trip.id}/approve`, "POST", {}, bea);
    expect(approved.status).toBe(200);
    expect(((await approved.json()) as TimeOff)).toMatchObject({ status: "approved", decided: { by: { id: bea } } });
    const afternoon = review.items.find((r) => r.part)!;
    expect((await send(`/time-off/${afternoon.id}/decline`, "POST", { note: "" }, bea)).status).toBe(400);
    const declined = await send(`/time-off/${afternoon.id}/decline`, "POST", { note: "We are short that Friday" }, bea);
    expect(((await declined.json()) as TimeOff)).toMatchObject({ status: "declined", decided: { note: "We are short that Friday" } });
    const notices = await withTenant(t.app.db, { tenantId }, (tx) => tx.execute<{ kind: string }>(sql`select kind from app.notifications where staff_id = ${ana} order by kind`));
    expect(notices.map((n) => n.kind)).toEqual(["time_off_approved", "time_off_declined"]);
    // Cruz takes his back.
    const cruzOwn = (await get<MyTimeOff>("/me/time-off", cruz)).items[0]!;
    const back = await send(`/me/time-off/${cruzOwn.id}/withdraw`, "POST", undefined, cruz);
    expect(((await back.json()) as TimeOff).status).toBe("withdrawn");
    expect((await get<TimeOffReview>("/time-off?view=waiting", ops)).items.map((r) => r.staff.id)).not.toContain(cruz);
  });

  it("PTO-03 booking a visit in approved time off asks first; a repeating booking skips those days; the visits booked are listed", async () => {
    // Booked before the time off was approved: it shows to move.
    const before = await book(plus(monday, 7), true);
    expect(before.status).toBe(201);
    const ask1 = await book(plus(monday, 1));
    expect(ask1.status).toBe(409);
    expect(await message(ask1)).toContain(`Anaïs Villaseñor has approved time off from ${monday} to ${plus(monday, 2)}.`);
    expect((await book(plus(monday, 1), true)).status).toBe(201);
    const series = await send("/visits/series", "POST", { clientId, authorizationId: authId, staffId: ana, day: monday, start: "11:00", end: "12:00", location: "home", weekdays: [1, 2, 3, 4], every: 1, count: 4, acknowledge: true });
    expect(series.status).toBe(201);
    const made = (await series.json()) as VisitSeriesResult;
    expect(made.skipped.filter((s) => s.reason === "time_off").map((s) => s.day)).toEqual([monday, plus(monday, 1), plus(monday, 2)]);
    const [trip] = (await get<TimeOffReview>("/time-off?view=approved", bea)).items;
    expect(trip!.toMove.map((v) => v.day)).toEqual([plus(monday, 1)]);
    // The Visits board names who is off that week.
    const week = await get<VisitWeek>(`/visits/week?week=${monday}`);
    expect(week.off).toEqual([{ staff: { id: ana, name: "Anaïs Villaseñor" }, firstDay: monday, lastDay: plus(monday, 2), part: null }]);
  });

  it("PTO-04 CONTENT-09 shows a month of who is off to those who decide, and names only on the company calendar", async () => {
    const cal = await get<TimeOffCalendar>(`/time-off/calendar?month=${monday.slice(0, 7)}`, ops);
    const days = cal.days.filter((d) => d.day >= monday && d.day <= plus(monday, 2));
    expect(days.length).toBeGreaterThanOrEqual(1);
    expect(days[0]!.off[0]).toMatchObject({ staff: { id: ana }, part: null, kind: { code: "vacation" } });
    // Anyone signed in can read who is off, without kinds or notes.
    const who = await get<WhoIsOff>(`/time-off/who-is-off?from=${monday}&to=${plus(monday, 6)}`, cruz);
    expect(who.items).toEqual([{ staff: { id: ana, name: "Anaïs Villaseñor" }, firstDay: monday, lastDay: plus(monday, 2), part: null }]);
    expect(JSON.stringify(who)).not.toContain("Family trip");
    // The company calendar (CONTENT-09) shows the same to everyone: names and days, no kind or note.
    const company = await get<CompanyCalendar>(`/calendar?month=${monday.slice(0, 7)}`, cruz);
    expect(company.off).toContainEqual({ staff: { id: ana, name: "Anaïs Villaseñor" }, firstDay: monday, lastDay: plus(monday, 2), part: null });
    expect(JSON.stringify(company.off)).not.toContain("vacation");
    expect((await call(`/time-off/who-is-off?from=${monday}&to=${plus(monday, 90)}`)).status).toBe(400);
    // The calendar is for those who decide.
    expect((await call(`/time-off/calendar`, { headers: { "x-tendline-dev-staff": cruz } })).status).toBe(403);
  });

  it("PTO-05 pays approved paid time off day by day under its earning code, leaves out holidays and unpaid kinds, and locks it once exported", async () => {
    // Sick Monday to Friday two weeks back, with a holiday on the Wednesday.
    // The API takes only holidays still to come, so the past one goes in as a row.
    await withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`insert into app.holidays (day, name) values (${plus(pastMonday, 2)}, 'Fixture Closed Day')`));
    const sick = (await (await ask(cruz, { kindId: kind("sick").id, firstDay: pastMonday, lastDay: plus(pastMonday, 6) })).json()) as TimeOff;
    expect(sick.hours).toBe(32);
    const unpaid = (await (await ask(ana, { kindId: kind("unpaid").id, firstDay: plus(pastMonday, 3), lastDay: plus(pastMonday, 3) })).json()) as TimeOff;
    expect(unpaid.hours).toBe(0);
    expect((await send(`/time-off/${sick.id}/approve`, "POST", {}, ops)).status).toBe(200);
    expect((await send(`/time-off/${unpaid.id}/approve`, "POST", {}, bea)).status).toBe(200);
    const period = (await (await send("/payroll", "POST", { startsOn: pastMonday, endsOn: plus(pastMonday, 6) })).json()) as PayPeriodDetail;
    expect(period.lines.filter((l) => l.staff.id === cruz).map((l) => [l.day, l.payCode, l.hours, l.visits])).toEqual([
      [pastMonday, "SICK", 8, 0],
      [plus(pastMonday, 1), "SICK", 8, 0],
      [plus(pastMonday, 3), "SICK", 8, 0],
      [plus(pastMonday, 4), "SICK", 8, 0],
    ]);
    expect(period.lines.filter((l) => l.staff.id === ana)).toEqual([]);
    expect((await send(`/payroll/${period.id}/export`, "POST")).status).toBe(200);
    // Paid: it can't be taken back, and the days are never paid twice.
    expect(await message(await send(`/me/time-off/${sick.id}/withdraw`, "POST", undefined, cruz))).toBe("Part of this time off was paid in an exported pay period. Ask the office");
    const [paid] = await withTenant(t.app.db, { tenantId }, (tx) => tx.execute<{ n: number }>(sql`select count(*)::int as n from app.time_off_paid where time_off_id = ${sick.id}`));
    expect(paid!.n).toBe(4);
    await expect(withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`update app.time_off set status = 'withdrawn', decided_by = null, decided_at = null where id = ${sick.id}`))).rejects.toThrow();
  });

  it("PTO-05 SCHED-03 pays a whole day off the hours the person is scheduled that day, as they were when it was approved", async () => {
    const week = (windows: Array<{ weekday: number; starts: string; ends: string }>) => send(`/staff/${ana}/availability`, "PUT", { windows }, ops);
    // Monday 9 to 3 in two stretches that overlap, Tuesday 2.5 hours, Saturday 2 hours.
    const set = await week([
      { weekday: 1, starts: "09:00", ends: "13:00" },
      { weekday: 1, starts: "12:00", ends: "15:00" },
      { weekday: 2, starts: "09:00", ends: "11:30" },
      { weekday: 6, starts: "10:00", ends: "12:00" },
    ]);
    expect(set.status).toBe(200);
    const first = plus(pastMonday, 7);
    const trip = (await (await ask(ana, { firstDay: first, lastDay: plus(first, 6) })).json()) as TimeOff;
    expect(trip.hours).toBe(10.5);
    expect((await send(`/time-off/${trip.id}/approve`, "POST", {}, bea)).status).toBe(200);
    // Longer hours set after the approval don't change what was approved.
    expect((await week([{ weekday: 3, starts: "06:00", ends: "22:00" }])).status).toBe(200);
    expect((await get<MyTimeOff>("/me/time-off", ana)).items.find((r) => r.id === trip.id)!.hours).toBe(10.5);
    const next = (await get<PayrollOverview>("/payroll")).periods.find((p) => p.startsOn === first)!;
    const period = await get<PayPeriodDetail>(`/payroll/${next.id}`);
    expect(period.lines.filter((l) => l.staff.id === ana).map((l) => [l.day, l.payCode, l.hours])).toEqual([
      [first, "PTO", 6],
      [plus(first, 1), "PTO", 2.5],
      [plus(first, 5), "PTO", 2],
    ]);
    // A day with no hours in the week pays none, and has no row when the period is exported.
    expect((await send(`/payroll/${next.id}/export`, "POST")).status).toBe(200);
    const paid = await withTenant(t.app.db, { tenantId }, (tx) => tx.execute<{ hours: number }>(sql`select hours::float8 as hours from app.time_off_paid where time_off_id = ${trip.id} order by day`));
    expect(paid.map((p) => p.hours)).toEqual([6, 2.5, 2]);
  });
});
