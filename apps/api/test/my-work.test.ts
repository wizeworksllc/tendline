// NAV-15 SCHED-05 VISIT-19 EXP-05 (D-91): the consultant app's own lists.
// Synthetic people only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import { CLIENT_SERVICES, type ClientDetail, type FacilityList, type MyDay, type MyServiceLogs, type MyVisits, type MySchedule, type MyStatus, type MyTravel, type MyVisit, type RegionalCenterDetail, type RegionalCenterSummary, type ServiceLogAttention, type ServiceLogPeople, type StaffDetail } from "@tendline/contracts";
import { createApp } from "../src/app.ts";

let t: TestDatabase;
const send = (path: string, method = "GET", body?: object, staff?: string) =>
  createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true }).request(`http://x/api/v1${path}`, {
    method,
    headers: { host: "app.demo.localhost", "content-type": "application/json", ...(staff ? { "x-tendline-dev-staff": staff } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
const json = async <T>(res: Response | Promise<Response>) => (await (await res).json()) as T;
const mine = <T>(path: string, staff: string) => json<T>(send(path, "GET", undefined, staff));
const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);

let tenantId: string;
let cam: string;
let noa: string;
let clientId: string;
let auth: string;
let facility: string;
/** Visit IDs by what they are. */
const visit: Record<string, string> = {};
let session: string;

const run = <T extends Record<string, unknown>>(q: ReturnType<typeof sql>) => withTenant(t.app.db, { tenantId }, (tx) => tx.execute<T>(q));
/** A visit `hours` from now, one hour long, with its check-in and check-out when it has them. */
async function addVisit(key: string, staff: string, hours: number, status: string, times: { in?: boolean; out?: boolean } = {}) {
  const start = sql`now() + make_interval(hours => ${hours}::int)`;
  const [row] = await run<{ id: string }>(sql`insert into app.visits (authorization_id, client_id, staff_id, scheduled_start, scheduled_end, status, location_type, cancel_reason, check_in_at, check_out_at)
    values (${auth}, ${clientId}, ${staff}, ${start}, ${start} + interval '1 hour', ${status}, 'home', ${status === "cancelled" ? "Rain" : null},
      ${times.in ? start : sql`null`}, ${times.out ? sql`${start} + interval '50 minutes'` : sql`null`}) returning id`);
  visit[key] = row!.id;
}

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({
    ownerUrl: t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner"),
    tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)),
    withLocalDomains: true,
  });
  tenantId = (await resolveTenant(t.app.db, "app.demo.localhost"))!.tenantId;
  const person = async (name: string) =>
    (await json<StaffDetail>(send("/staff", "POST", { name, email: `${name.toLowerCase().replace(/ /g, ".")}@demo.example.test`, roles: ["consultant"], title: "Consultant" }))).id;
  cam = await person("Cam Consultant");
  noa = await person("Noa Consultant");
  const centerId = (await json<{ items: RegionalCenterSummary[] }>(send("/settings/regional-centers"))).items[0]!.id;
  const center = await json<RegionalCenterDetail>(send(`/settings/regional-centers/${centerId}`));
  clientId = (await json<ClientDetail>(send("/clients", "POST", { firstName: "Ana", lastName: "Fixture", dob: "2012-03-03", regionalCenterId: centerId, services: ["consulting"] }))).id;
  auth = (
    await json<ClientDetail>(send(`/clients/${clientId}/authorizations`, "POST", { vendorServiceId: center.services[0]!.id, number: "55500191", startDate: day(-60), endDate: day(60), unitsAuthorized: 80 }))
  ).authorizations[0]!.id;
  facility = (await json<FacilityList>(send("/settings/facilities", "POST", { name: "Maple Home", type: "group_home", addressLine: "1 Fake Lane", city: "Fresno", zip: "93701" }))).items[0]!.id;

  await addVisit("ahead", cam, 48, "scheduled");
  await addVisit("cancelled", cam, 50, "cancelled");
  await addVisit("theirs", noa, 52, "scheduled");
  await addVisit("unfinished", cam, -5, "in_progress", { in: true, out: true });
  await addVisit("back", cam, -30, "sent_back", { in: true, out: true });
  await addVisit("sent", cam, -54, "submitted", { in: true, out: true });
  session = (
    await run<{ id: string }>(sql`insert into app.facility_sessions (facility_id, staff_id, service, scheduled_start, scheduled_end)
      values (${facility}, ${cam}, 'training', now() + interval '47 hours', now() + interval '48 hours') returning id`)
  )[0]!.id;
}, 120_000);

afterAll(async () => {
  await t?.drop();
});

describe("NAV-15 the consultant app's own lists (D-91)", () => {
  it("SCHED-05 shows a person their own visits and sessions in the days asked for, and nobody else's", async () => {
    const s = await mine<MySchedule>(`/me/schedule?from=${day(1)}&to=${day(4)}`, cam);
    expect(s.visits.map((v) => v.id)).toEqual([visit.ahead]);
    expect(s.sessions.map((x) => x.id)).toEqual([session]);
    expect((await mine<MySchedule>(`/me/schedule?from=${day(1)}&to=${day(4)}`, noa)).visits.map((v) => v.id)).toEqual([visit.theirs]);
  });

  it("SCHED-05 shows this week, Monday to Sunday, with no days asked for, and never more than six weeks", async () => {
    const week = await mine<MySchedule>("/me/schedule?from=nonsense", cam);
    expect(new Date(`${week.from}T12:00:00Z`).getUTCDay()).toBe(1);
    expect(week.from <= week.today && week.today <= week.to).toBe(true);
    const long = await mine<MySchedule>("/me/schedule?from=2027-01-01&to=2028-01-01", cam);
    expect(long.to).toBe("2027-02-11");
  });

  it("VISIT-19 puts every service log the person owes in one To do list: sent back, then late, then to submit (D-99, D-128)", async () => {
    const list = await mine<MyServiceLogs>("/me/service-logs?view=todo", cam);
    expect(list).toMatchObject({ view: "todo", counts: { all: 3, sent_back: 1, late: 0, to_submit: 1, review: 1, approved: 0 }, owed: { sent_back: 1, late: 0, to_submit: 1 } });
    expect(list.items.map((x) => [x.visit.id, x.group])).toEqual([
      [visit.back, "sent_back"],
      [visit.unfinished, "to_submit"],
    ]);
    const unfinished = list.items[1]!;
    // Due the agency's 24 hours after check-out (D-42); not submitted yet.
    expect(unfinished.dueAt).not.toBeNull();
    expect(unfinished.submittedAt).toBeNull();
    expect((await mine<MyServiceLogs>("/me/service-logs?view=review", cam)).items.map((x) => [x.visit.id, x.group])).toEqual([[visit.sent, "review"]]);
    expect((await mine<MyServiceLogs>("/me/service-logs", noa)).counts).toEqual({ all: 0, sent_back: 0, late: 0, to_submit: 0, review: 0, approved: 0 });
  });

  it("VISIT-19 marks a service log late the agency's hours after check-out (D-42)", async () => {
    await addVisit("old", cam, -40, "in_progress", { in: true, out: true });
    const list = await mine<MyServiceLogs>("/me/service-logs?view=todo", cam);
    expect(list.counts).toMatchObject({ sent_back: 1, late: 1, to_submit: 1 });
    expect(list.items.map((x) => x.group)).toEqual(["sent_back", "late", "to_submit"]);
    expect(list.items[1]!.visit.id).toBe(visit.old);
    await run(sql`update app.visits set status = 'cancelled', cancel_reason = 'Test' where id = ${visit.old}`);
  });

  it("VISIT-19 names who reviews the service logs, D-148 lists All with the owed ones on top, and finds one by name", async () => {
    await run(sql`update app.staff set supervisor_id = ${noa} where id = ${cam}`);
    await addVisit("done", cam, -80, "approved", { in: true, out: true });
    const approved = await mine<MyServiceLogs>("/me/service-logs?view=approved", cam);
    expect((await mine<MyVisit>(`/me/visits/${visit.done}`, cam)).reviewer?.id).toBe(noa);
    expect(approved.items.map((x) => [x.visit.id, x.group])).toEqual([[visit.done, "approved"]]);
    // D-139: All and Approved are every service log, however old, and never a visit still to happen.
    await addVisit("ancient", cam, -24 * 200, "billed", { in: true, out: true });
    expect((await mine<MyServiceLogs>("/me/service-logs?view=approved", cam)).items.map((x) => x.visit.id)).toEqual([visit.done, visit.ancient]);
    const all = await mine<MyServiceLogs>("/me/service-logs?page=99", cam);
    expect(all.items.map((x) => [x.visit.id, x.group])).toEqual([
      [visit.back, "sent_back"],
      [visit.unfinished, "to_submit"],
      [visit.sent, "review"],
      [visit.done, "approved"],
      [visit.ancient, "approved"],
    ]);
    expect(all).toMatchObject({ view: "all", page: 1, total: 5, counts: { all: 5 } });
    // VISIT-33 (D-155): sorted and a page at a time in any view, with the same counts.
    expect(await mine<MyServiceLogs>("/me/service-logs?size=10", cam)).toMatchObject({ page: 1, total: 5, counts: { all: 5 } });
    const oldest = (await mine<MyServiceLogs>("/me/service-logs?sort=visit&size=10", cam)).items;
    expect(oldest[0]!.visit.id).toBe(visit.ancient);
    expect((await mine<MyServiceLogs>("/me/service-logs?sort=-visit&size=10", cam)).items.map((x) => x.visit.id)).toEqual(oldest.map((x) => x.visit.id).toReversed());
    expect((await mine<MyServiceLogs>("/me/service-logs?sort=-status", cam)).items.map((x) => x.group)).toEqual(["approved", "approved", "review", "to_submit", "sent_back"]);
    const find = async (body: object) => {
      const res = await send("/me/service-logs/search", "POST", body, cam);
      expect(res.status).toBe(200);
      return ((await res.json()) as ServiceLogPeople).people;
    };
    const person = all.items[0]!.visit.client;
    expect((await find({ q: "ana fix" })).map((x) => x.id)).toEqual([person.id]);
    expect(await find({ q: "nobody" })).toEqual([]);
    // D-154: one individual and one month narrow the list and its counts; the pill lists what is owed in any month.
    expect(await mine<MyServiceLogs>(`/me/service-logs?client=${person.id}`, cam)).toMatchObject({ total: 5, client: { id: person.id } });
    const old = all.items.at(-1)!.visit.scheduledStart.day.slice(0, 7);
    expect(await mine<MyServiceLogs>(`/me/service-logs?month=${old}`, cam)).toMatchObject({ total: 1, counts: { all: 1, approved: 1 }, owed: { sent_back: 1, to_submit: 1 }, items: [{ visit: { id: visit.ancient } }] });
    const pill = await mine<ServiceLogAttention>("/me/service-logs/attention", cam);
    expect(pill.review).toBe(1);
    expect(pill.groups.map((g) => [g.key, g.ids])).toEqual([["todo", [visit.unfinished]], ["sent_back", [visit.back]]]);
    expect((await mine<ServiceLogAttention>("/me/service-logs/attention", noa)).groups).toEqual([]);
    // D-161: by words typed, only ever the person's own.
    const words = async (who: string, q: string) => ((await (await send("/me/service-logs/list", "POST", { q }, who)).json()) as MyServiceLogs).total;
    expect(await words(cam, "ana fix")).toBe(5);
    expect(await words(cam, "nobody")).toBe(0);
    expect(await words(noa, "ana fix")).toBe(0);
    // One service narrows the list and its counts, never what is owed in all.
    const kind = all.items[0]!.visit.service.kind!;
    const other = CLIENT_SERVICES.find((k) => k !== kind)!;
    expect((await mine<MyServiceLogs>(`/me/service-logs?service=${kind}`, cam)).total).toBe(5);
    expect(await mine<MyServiceLogs>(`/me/service-logs?service=${other}`, cam)).toMatchObject({ items: [], counts: { all: 0 }, owed: { sent_back: 1, to_submit: 1 } });
    await run(sql`update app.staff set supervisor_id = null where id = ${cam}`);
  });

  it("VISIT-35 D-169 lists the person's own visits, booked to approved, and where each log stands", async () => {
    const all = await mine<MyVisits>("/me/visits", cam);
    const [n] = await run<{ n: number }>(sql`select count(*)::int as n from app.visits where staff_id = ${cam}`);
    expect(all.total).toBe(n!.n);
    expect(all.counts.all).toBe(all.total);
    expect(all.items.find((x) => x.visit.id === visit.back)).toMatchObject({ group: "sent_back" });
    // A visit that is only booked has no log to stand anywhere.
    const booked = await mine<MyVisits>("/me/visits?view=booked", cam);
    expect(booked.items.every((x) => x.group === null && x.visit.status === "scheduled")).toBe(true);
    const todo = await mine<MyVisits>("/me/visits?view=todo", cam);
    expect(todo.items.map((x) => x.visit.id)).toEqual(expect.arrayContaining([visit.back, visit.unfinished]));
    expect((await mine<MyVisits>("/me/visits", noa)).items.map((x) => x.visit.id)).not.toContain(visit.back);
  });

  it("NAV-15 counts the service logs to submit or fix, and the visit under way", async () => {
    expect(await mine<MyStatus>("/me/status", cam)).toEqual({ underWay: null, serviceLogs: 2 });
    await addVisit("now", noa, -1, "in_progress", { in: true });
    const s = await mine<MyStatus>("/me/status", noa);
    expect(s.serviceLogs).toBe(0);
    expect(s.underWay?.kind).toBe("visit");
    expect(s.underWay!.minutes).toBeGreaterThanOrEqual(60);
  });

  it("EXP-05 adds up a month of the person's own mileage and expenses", async () => {
    await run(sql`insert into app.mileage_rates (rate_mills, effective_from) values (700, '2020-01-01') on conflict do nothing`);
    await run(sql`insert into app.trips (visit_id, from_kind, claimed_miles, calculated_miles, rate_mills) values (${visit.sent}, 'none', 12.4, 12.4, 700)`);
    await run(sql`insert into app.visit_expenses (visit_id, category, amount_cents, note) values (${visit.sent}, 'parking', 650, 'Garage')`);
    const [when] = await run<{ month: string }>(sql`select to_char(scheduled_start at time zone 'America/Los_Angeles', 'YYYY-MM') as month from app.visits where id = ${visit.sent}`);
    const travel = await mine<MyTravel>(`/me/travel?month=${when!.month}`, cam);
    expect(travel.items).toMatchObject([{ id: visit.sent, kind: "visit", name: "Ana Fixture", miles: 12.4, mileageCents: 868, expenses: [{ category: "parking", amountCents: 650, note: "Garage", receipt: false }] }]);
    expect(travel.totals).toEqual({ miles: 12.4, mileageCents: 868, expensesCents: 650 });
    // D-101: the row names the visit's service, and the page says what a mile pays today.
    expect(travel.items[0]!.serviceName).toEqual(expect.any(String));
    expect(travel.items[0]!.sessionService).toBeNull();
    expect(travel.rateMills).toBe(700);
    expect((await mine<MyTravel>(`/me/travel?month=${when!.month}`, noa)).items).toEqual([]);
  });

  it("PLAT-03 NAV-15 records a read of each list, with how many and no names", async () => {
    const rows = await run<{ list: string; detail: string }>(sql`select detail->>'list' as list, detail::text as detail from app.audit_events where detail->>'list' like 'my\\_%'`);
    for (const list of ["my_schedule", "my_service_logs:todo", "my_travel"]) expect(rows.some((r) => r.list === list), list).toBe(true);
    expect(rows.every((r) => !r.detail.includes("Fixture"))).toBe(true);
  });
});

describe("VISIT-01 the whole day on the consultant's Today (D-92)", () => {
  /** A person of their own, so the day holds only what a test puts in it. */
  const newPerson = async (name: string) =>
    (await json<StaffDetail>(send("/staff", "POST", { name, email: `${name.toLowerCase().replace(/ /g, ".")}@demo.example.test`, roles: ["consultant"], title: "Consultant" }))).id;
  const today = (time: string) => sql`((current_date + ${time}::time)::timestamptz)`;

  it("VISIT-01 VISIT-10 drives from a visit to a facility session, and says where each is", async () => {
    const dia = await newPerson("Dia Consultant");
    await run(sql`update app.staff set start_lat = 36.73, start_lng = -119.79 where id = ${dia}`);
    await run(sql`update app.clients set address_line = '2 Fake Street', city = 'Clovis', address_lat = 36.81, address_lng = -119.79 where id = ${clientId}`);
    await run(sql`update app.facilities set address_lat = 36.74, address_lng = -119.79 where id = ${facility}`);
    const [v] = await run<{ id: string }>(sql`insert into app.visits (authorization_id, client_id, staff_id, scheduled_start, scheduled_end, status, location_type)
      values (${auth}, ${clientId}, ${dia}, ${today("22:00")}, ${today("22:30")}, 'scheduled', 'home') returning id`);
    const [s] = await run<{ id: string }>(sql`insert into app.facility_sessions (facility_id, staff_id, service, scheduled_start, scheduled_end)
      values (${facility}, ${dia}, 'training', ${today("23:00")}, ${today("23:30")}) returning id`);
    const day = await mine<MyDay>("/me/day", dia);
    expect(day.drives.map((d) => [d.stopId, d.done])).toEqual([[v!.id, false], [s!.id, false]]);
    // The session's drive starts at the visit: about 6.3 miles at 25 miles an hour, and 5 minutes to spare.
    expect(day.drives[1]).toMatchObject({ minutes: 15, leaveBy: "22:40" });
    expect(day.stops).toEqual([
      expect.objectContaining({ id: v!.id, facility: null, address: { line: "2 Fake Street", city: "Clovis" }, planId: null }),
      expect.objectContaining({ id: s!.id, facility: "Maple Home", address: { line: "1 Fake Lane", city: "Fresno" }, planId: null }),
    ]);
    expect(day.week.booked).toBe(60);
    expect(day.next).toBeNull();

    // VISIT-22 D-175: an agency that keeps drive times out of the app sends none, and the stops stay.
    await run(sql`insert into app.agency_settings (drive_times) values (false) on conflict (tenant_id) do update set drive_times = false`);
    const quiet = await mine<MyDay>("/me/day", dia);
    expect(quiet.drives).toEqual([]);
    expect(quiet.stops).toEqual(day.stops);
    await run(sql`update app.agency_settings set drive_times = true`);

    // Both done: the addresses go, and the next visit on a later day takes the top, with its units.
    await run(sql`update app.visits set status = 'submitted', check_in_at = scheduled_start - interval '1 day', check_out_at = scheduled_start - interval '23 hours' where id = ${v!.id}`);
    await run(sql`update app.facility_sessions set status = 'done', check_in_at = scheduled_start - interval '1 day', check_out_at = scheduled_start - interval '23 hours' where id = ${s!.id}`);
    await addVisit("diaNext", dia, 72, "scheduled");
    const after = await mine<MyDay>("/me/day", dia);
    expect(after.drives.every((d) => d.done)).toBe(true);
    expect(after.next?.id).toBe(visit.diaNext);
    expect(after.stops.map((x) => [x.id, x.address === null])).toEqual([[v!.id, true], [s!.id, true], [visit.diaNext, false]]);
    expect(after.unitsLeft.map((u) => u.visitId)).toEqual([visit.diaNext]);
  });

  it("APPR-03 gives the reviewer's last words on a note sent back", async () => {
    await run(sql`insert into app.approvals (visit_id, decision, comment, decided_by, decided_at) values
      (${visit.back}, 'sent_back', 'First words', ${noa}, now() - interval '2 hours'), (${visit.back}, 'sent_back', 'Say who was there', ${noa}, now() - interval '1 hour')`);
    const day = await mine<MyDay>("/me/day", cam);
    expect(day.sentBack).toEqual([{ visitId: visit.back, by: "Noa Consultant", words: "Say who was there" }]);
    expect((await mine<MyDay>("/me/day", noa)).sentBack).toEqual([]);
  });

  it("CRISIS-01 shows the person's own shift, now or within a week, and nobody else's", async () => {
    const ana = await newPerson("Ana Oncall");
    const shift = (from: string, to: string) => run(sql`insert into app.on_call_shifts (staff_id, starts_at, ends_at) values (${ana}, now() + ${from}::interval, now() + ${to}::interval)`);
    await shift("9 days", "10 days");
    expect((await mine<MyDay>("/me/day", ana)).onCall).toBeNull();
    await shift("2 days", "3 days");
    expect((await mine<MyDay>("/me/day", ana)).onCall?.now).toBe(false);
    await shift("-1 hour", "1 hour");
    expect((await mine<MyDay>("/me/day", ana)).onCall?.now).toBe(true);
    expect((await mine<MyDay>("/me/day", noa)).onCall).toBeNull();
  });
});
