// TIME-01 to TIME-04 (D-70): paid time outside visits. Staff log it, a
// supervisor approves or sends it back, and approved time goes to payroll.
// Synthetic people only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import type { ClientDetail, MyTime, PayPeriodDetail, RegionalCenterDetail, RegionalCenterSummary, StaffDetail, TimeEntry, TimeKind, TimeReview } from "@tendline/contracts";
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
const inDays = (n: number) => {
  const d = new Date(`${agencyToday()}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

let tenantId: string;
let ana: string; // consultant on Bea's team
let bea: string; // BCBA
let cruz: string; // consultant on nobody's team
let ops: string; // operations
let planning: TimeKind;
let clientId: string;
let authId: string;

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
    await send("/clients", "POST", { firstName: "Itzel", lastName: "Marchetti", dob: "2012-05-09", regionalCenterId: center.id, services: ["fbs"], uci: "7320001" })
  ).json()) as ClientDetail).id;
  authId = ((await (
    await send(`/clients/${clientId}/authorizations`, "POST", { vendorServiceId: fbs.id, number: "TIME-1", startDate: inDays(-60), endDate: inDays(200), unitsAuthorized: 2000 })
  ).json()) as ClientDetail).authorizations.find((a) => a.number === "TIME-1")!.id;
  const mine = await get<MyTime>("/me/time", ana);
  planning = mine.kinds.find((k) => k.code === "program_planning")!;
});
afterAll(async () => {
  await t?.drop();
});

const log = (as: string, body: object) => send("/me/time", "POST", { kindId: planning.id, day: inDays(-2), start: "13:00", end: "14:30", note: "Wrote next month's plan", ...body }, as);

describe("Time outside visits (TIME-01 to TIME-04)", () => {
  it("TIME-01 gives each agency the default kinds with earning codes, and lets it add, rename and switch one off", async () => {
    const { items } = await get<{ items: TimeKind[] }>("/settings/time-kinds");
    expect(items.map((k) => k.code)).toEqual(["program_planning", "report_writing", "admin", "training", "meeting"]);
    expect(items.find((k) => k.code === "report_writing")).toMatchObject({ earningCode: "REPORTS", active: true, name: null });
    expect((await send("/settings/time-kinds", "POST", { earningCode: "DRIVE" })).status).toBe(400);
    const made = await send("/settings/time-kinds", "POST", { name: "Driving between sites", nameEs: "Manejo entre sitios", earningCode: "DRIVE" });
    expect(made.status).toBe(201);
    const drive = (await made.json()) as TimeKind;
    expect((await send(`/settings/time-kinds/${drive.id}`, "PATCH", { active: false })).status).toBe(200);
    const mine = await get<MyTime>("/me/time", ana);
    expect(mine.kinds.map((k) => k.id)).not.toContain(drive.id);
    const off = await log(ana, { kindId: drive.id });
    expect(off.status).toBe(400);
    expect(await message(off)).toBe("That kind of time is switched off. Choose another");
    // Staff can't change the agency's kinds.
    expect((await send("/settings/time-kinds", "POST", { name: "Mine", earningCode: "X" }, ana)).status).toBe(403);
  });

  it("TIME-01 logs time with a kind, day, times and note; refuses future, too old, too long and backwards", async () => {
    const res = await log(ana, {});
    expect(res.status).toBe(201);
    const made = (await res.json()) as TimeEntry;
    expect(made).toMatchObject({ day: inDays(-2), start: "13:00", end: "14:30", minutes: 90, status: "submitted", decided: null, paid: false, note: "Wrote next month's plan" });
    expect(made.staff.id).toBe(ana);
    expect(await message(await log(ana, { day: inDays(1) }))).toBe("Log time once it is done: the end is still to come");
    expect(await message(await log(ana, { day: inDays(-40) }))).toBe("Log time within 31 days. For older time, ask the office");
    expect((await log(ana, { start: "15:00", end: "14:00", day: inDays(-3) })).status).toBe(400);
    const mine = await get<MyTime>("/me/time", ana);
    expect(mine.items.map((e) => e.id)).toEqual([made.id]);
    // One not yet approved is taken back.
    const extra = (await (await log(ana, { day: inDays(-4) })).json()) as TimeEntry;
    expect((await send(`/me/time/${extra.id}`, "DELETE", undefined, ana)).status).toBe(204);
    expect((await get<MyTime>("/me/time", ana)).items.map((e) => e.id)).toEqual([made.id]);
  });

  it("TIME-02 refuses time that overlaps the person's own visit or other logged time", async () => {
    const again = await log(ana, { start: "14:00", end: "15:00" });
    expect(again.status).toBe(400);
    expect(await message(again)).toBe("This overlaps other time already logged from 13:00 to 14:30. Change the times so they don't overlap");
    // A visit the same afternoon, put straight in the table: the check reads visits, not how they were made.
    await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute(sql`
        insert into app.visits (tenant_id, client_id, staff_id, authorization_id, scheduled_start, scheduled_end)
        values (${tenantId}, ${clientId}, ${ana}, ${authId}, (${inDays(-2)}::date + time '16:00') at time zone 'America/Los_Angeles',
          (${inDays(-2)}::date + time '17:00') at time zone 'America/Los_Angeles')`),
    );
    const clash = await log(ana, { start: "16:30", end: "17:30" });
    expect(clash.status).toBe(400);
    expect(await message(clash)).toBe("This overlaps a visit from 16:00 to 17:00. Change the times so they don't overlap");
    // Someone else's time at the same hour is fine.
    expect((await log(cruz, {})).status).toBe(201);
  });

  it("TIME-03 shows a BCBA only their own team's time; Operations sees everyone's but their own", async () => {
    const bcba = await get<TimeReview>("/time?view=waiting", bea);
    expect(bcba.items.map((e) => e.staff.id)).toEqual([ana]);
    const office = await get<TimeReview>("/time?view=waiting", ops);
    expect(new Set(office.items.map((e) => e.staff.id))).toEqual(new Set([ana, cruz]));
    expect(office.counts.waiting).toBe(2);
    // A consultant may not open the review list.
    expect((await call("/time", { headers: { "x-tendline-dev-staff": ana } })).status).toBe(403);
    // The BCBA can't decide on Cruz's time.
    const cruzEntry = office.items.find((e) => e.staff.id === cruz)!;
    expect((await send(`/time/${cruzEntry.id}/approve`, "POST", {}, bea)).status).toBe(404);
    // Nobody approves their own time.
    const own = (await (await log(ops, { start: "08:00", end: "09:00" })).json()) as TimeEntry;
    expect((await send(`/time/${own.id}/approve`, "POST", {}, ops)).status).toBe(404);
  });

  it("TIME-03 sends time back with a reason and a notice; the fix goes to the supervisor again", async () => {
    const [entry] = (await get<TimeReview>("/time?view=waiting", bea)).items;
    expect((await send(`/time/${entry!.id}/send-back`, "POST", { note: "" }, bea)).status).toBe(400);
    const back = await send(`/time/${entry!.id}/send-back`, "POST", { note: "Split the planning from the meeting" }, bea);
    expect(back.status).toBe(200);
    expect(((await back.json()) as TimeEntry)).toMatchObject({ status: "sent_back", decided: { by: { id: bea }, note: "Split the planning from the meeting" } });
    const [notice] = await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute<{ kind: string }>(sql`select kind from app.notifications where staff_id = ${ana} and entity_id = ${entry!.id}`),
    );
    expect(notice?.kind).toBe("time_sent_back");
    const fixed = await send(`/me/time/${entry!.id}`, "PATCH", { kindId: planning.id, day: inDays(-2), start: "13:00", end: "14:00", note: "Planning only" }, ana);
    expect(fixed.status).toBe(200);
    expect(((await fixed.json()) as TimeEntry)).toMatchObject({ status: "submitted", decided: null, minutes: 60 });
    const approved = await send(`/time/${entry!.id}/approve`, "POST", {}, bea);
    expect(approved.status).toBe(200);
    expect(((await approved.json()) as TimeEntry).status).toBe("approved");
    // Approved time can't be changed or removed by the person.
    expect(await message(await send(`/me/time/${entry!.id}`, "DELETE", undefined, ana))).toBe("This time is approved. Ask your supervisor to send it back to remove it");
  });

  it("TIME-04 pays approved time under its kind's earning code, counts time still waiting, and locks it once exported", async () => {
    const office = await get<TimeReview>("/time?view=waiting", ops);
    const cruzEntry = office.items.find((e) => e.staff.id === cruz)!;
    const made = await send("/payroll", "POST", { startsOn: inDays(-10), endsOn: inDays(-1) });
    expect(made.status).toBe(201);
    const period = (await made.json()) as PayPeriodDetail;
    expect(period.lines.filter((l) => l.staff.id === ana)).toEqual([
      { staff: { id: ana, name: "Anaïs Villaseñor" }, day: inDays(-2), payCode: "PLANNING", visits: 0, hours: 1, miles: 0, mileageCents: 0, unratedMiles: 0, expensesCents: 0, late: false },
    ]);
    // Cruz's and Odalys's time wait for approval.
    expect(period.waitingTime).toBe(2);
    const exported = await send(`/payroll/${period.id}/export`, "POST");
    expect(exported.status).toBe(200);
    const [anaEntry] = (await get<MyTime>("/me/time", ana)).items;
    expect(anaEntry!.paid).toBe(true);
    // Paid time can't be sent back, and the table refuses any change.
    expect(await message(await send(`/time/${anaEntry!.id}/send-back`, "POST", { note: "Too late" }, bea))).toBe("This time was paid in an exported pay period and can't change");
    await expect(withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`delete from app.time_entries where id = ${anaEntry!.id}`))).rejects.toThrow();
    // Time approved after the export goes to the next period.
    expect((await send(`/time/${cruzEntry.id}/approve`, "POST", {}, ops)).status).toBe(200);
    const [still] = await withTenant(t.app.db, { tenantId }, (tx) => tx.execute<{ pay_period_id: string | null }>(sql`select pay_period_id from app.time_entries where id = ${cruzEntry.id}`));
    expect(still!.pay_period_id).toBeNull();
  });

  it("TIME-01 names the client the work was for, only one the person may see", async () => {
    // Cruz serves no client, so sees none and can't name one.
    expect((await get<MyTime>("/me/time", cruz)).clients).toEqual([]);
    const hidden = await log(cruz, { clientId, day: inDays(-5), start: "19:15", end: "20:00" });
    expect(hidden.status).toBe(400);
    expect(await message(hidden)).toBe("Choose one of your individuals, or none");
    // Operations sees every client.
    expect((await get<MyTime>("/me/time", ops)).clients).toEqual([{ id: clientId, name: "Itzel Marchetti" }]);
    const named = await log(ops, { clientId, day: inDays(-5), start: "19:15", end: "20:00", note: "Quarterly report" });
    expect(named.status).toBe(201);
    expect(((await named.json()) as TimeEntry).client).toEqual({ id: clientId, name: "Itzel Marchetti" });
  });

  it("TIME-01 TIME-03 gives a week of hours: the visits checked in to, other work, time sent back and who approves (D-101)", async () => {
    const day = inDays(-3);
    const at = (time: string) => sql`(${day}::date + ${time}::time) at time zone 'America/Los_Angeles'`;
    const [worked] = await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute<{ id: string }>(sql`
        insert into app.visits (tenant_id, client_id, staff_id, authorization_id, scheduled_start, scheduled_end, check_in_at, check_out_at)
        values (${tenantId}, ${clientId}, ${ana}, ${authId}, ${at("09:00")}, ${at("11:00")}, ${at("09:05")}, ${at("10:35")}) returning id`),
    );
    const week = await get<MyTime>(`/me/time?week=${day}`, ana);
    const monday = new Date(`${day}T12:00:00Z`);
    monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
    expect(week.week.monday).toBe(monday.toISOString().slice(0, 10));
    const visit = week.week.visits.find((v) => v.id === worked!.id);
    expect(visit).toMatchObject({ kind: "visit", name: "Itzel Marchetti", serviceName: expect.any(String), sessionService: null, day, start: "09:05", end: "10:35", endDay: null, minutes: 90 });
    // A visit booked but never checked in to is not worked time.
    expect(week.week.visits.every((v) => v.start !== "16:00")).toBe(true);
    expect(week.week.visitMinutes).toBe(week.week.visits.reduce((n, v) => n + v.minutes, 0));
    expect(week.supervisor).toEqual({ id: bea, name: "Beatriz Okonkwo" });
    expect((await get<MyTime>("/me/time", cruz)).supervisor).toBeNull();
    // Time sent back shows whatever week is asked for, until it is fixed.
    const old = (await (await log(ana, { day: inDays(-20), start: "08:00", end: "08:45" })).json()) as TimeEntry;
    expect((await send(`/time/${old.id}/send-back`, "POST", { note: "Which plan was this?" }, bea)).status).toBe(200);
    const now = await get<MyTime>("/me/time", ana);
    expect(now.sentBack.map((e) => e.id)).toEqual([old.id]);
    expect(now.week.monday).toBe(now.week.current);
    // The week stays between a year back and this week.
    expect((await get<MyTime>("/me/time?week=2001-01-03", ana)).week.monday).toBe(now.week.first);
    expect((await get<MyTime>(`/me/time?week=${inDays(30)}`, ana)).week.monday).toBe(now.week.current);
    expect((await get<MyTime>("/me/time?week=not-a-day", ana)).week.monday).toBe(now.week.current);
  });
});
