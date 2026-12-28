// SUP-01 to SUP-03 (D-71): supervision logs, the monthly target and each
// person's month against it, on a real database. Synthetic people only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import { REPORT_MONTHS } from "@tendline/contracts";
import type { ClientDetail, MySupervision, RegionalCenterDetail, RegionalCenterSummary, StaffDetail, Supervision, SupervisionReport, VisitDetail } from "@tendline/contracts";
import { createApp } from "../src/app.ts";
import { mySupervisionState } from "../src/supervision.ts";

let t: TestDatabase;
const host = "app.demo.localhost";
const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true });
const call = (path: string, init?: RequestInit, on = host) =>
  app().request(`http://x/api/v1${path}`, { ...init, headers: { host: on, "content-type": "application/json", ...init?.headers } });
const send = (path: string, method: string, body?: object, headers: Record<string, string> = {}, on = host) =>
  call(path, { method, headers, ...(body === undefined ? {} : { body: JSON.stringify(body) }) }, on);
const get = async <T>(path: string, headers: Record<string, string> = {}) => (await call(path, { headers })).json() as Promise<T>;
const as = (id: string) => ({ "x-tendline-dev-staff": id });

let tenantId: string;
let bcba: string;
let bcba2: string;
let c1: string;
let c2: string;
let c3: string;
let consultantOnly: string;
let billing: string;
let clientId: string;
let today: string;

const person = async (name: string, roles: string[], supervisorId?: string) =>
  ((await (await send("/staff", "POST", { name, email: `${name.toLowerCase().replace(/ /g, ".")}@demo.example.test`, roles, title: roles[0], ...(supervisorId ? { supervisorId } : {}) })).json()) as StaffDetail).id;

const log = (body: object, who: string) => send("/supervision", "POST", body, as(who));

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
  bcba = await person("Sup Bcba", ["bcba"]);
  bcba2 = await person("Sup Bcba Two", ["bcba"]);
  c1 = await person("Sup One", ["consultant"], bcba);
  c2 = await person("Sup Two", ["consultant"], bcba);
  c3 = await person("Sup Three", ["consultant"], bcba2);
  consultantOnly = c1;
  billing = await person("Sup Billing", ["billing"]);
  const client = (await (await send("/clients", "POST", { firstName: "Supervisada", lastName: "Fixture", dob: "2014-04-04", regionalCenterId: bay.id, services: [svc.kind], uci: "7700003", bcbaId: bcba })).json()) as ClientDetail;
  clientId = client.id;
  const withAuth = (await (await send(`/clients/${clientId}/authorizations`, "POST", { vendorServiceId: svc.id, number: "77700013", startDate: today.slice(0, 8) + "01", endDate: "2099-01-01", unitsAuthorized: 800 })).json()) as ClientDetail;
  // Ten delivered hours for Sup One today: one visit, checked in and out.
  const booked = (await (await send("/visits", "POST", { clientId, authorizationId: withAuth.authorizations[0]!.id, staffId: c1, day: today, start: "07:00", end: "07:45", location: "home", acknowledge: true })).json()) as VisitDetail;
  await withTenant(t.app.db, { tenantId }, (tx) =>
    tx.execute(sql`update app.visits set check_in_at = scheduled_start, check_out_at = scheduled_start + interval '10 hours', check_in_method = 'qr', status = 'submitted' where id = ${booked.id}`),
  );
}, 120_000);

afterAll(async () => {
  await t?.drop();
});

describe("SUP supervision", () => {
  it("SUP-01 SUP-03 a BCBA logs supervision for their team and sees each person's month against the target", async () => {
    const one = await log({ staffIds: [c1], day: today, minutes: 20, kind: "individual", mode: "in_person", clientId, notes: "Watched prompting fade." }, bcba);
    expect(one.status).toBe(201);
    const made = (await one.json()) as Supervision;
    expect(made).toMatchObject({ supervisor: { id: bcba }, people: [{ id: c1 }], client: { id: clientId }, notes: "Watched prompting fade.", canChange: true });
    expect((await log({ staffIds: [c1, c2], day: today, minutes: 15, kind: "group", mode: "remote" }, bcba)).status).toBe(201);

    const r = await get<SupervisionReport>("/reports/supervision?team=me", as(bcba));
    expect(r.target).toEqual({ percent: 5, meetings: 2 });
    expect(r.rows.map((x) => x.person.id).sort()).toEqual([c1, c2].sort());
    // 10 hours call for 30 minutes at 5%; 35 minutes in 2 meetings meets it.
    expect(r.rows.find((x) => x.person.id === c1)).toMatchObject({ hours: 10, minutes: 35, meetings: 2, targetMinutes: 30, share: 5.8, state: "met" });
    expect(r.rows.find((x) => x.person.id === c2)).toMatchObject({ hours: 0, minutes: 15, meetings: 1, share: null, state: "no_hours" });
    expect(r.logs).toHaveLength(2);
    expect(r.people.map((x) => x.id).sort()).toEqual([c1, c2].sort());
    expect(r.supervisors).toEqual([{ id: bcba, name: "Sup Bcba" }]);

    // A BCBA logs only for their own team, as themselves; the kind matches the people; not ahead of today.
    expect((await log({ staffIds: [c3], day: today, minutes: 20, kind: "individual", mode: "remote" }, bcba)).status).toBe(400);
    expect((await log({ supervisorId: bcba2, staffIds: [c1], day: today, minutes: 20, kind: "individual", mode: "remote" }, bcba)).status).toBe(400);
    expect((await log({ staffIds: [c1, c2], day: today, minutes: 20, kind: "individual", mode: "remote" }, bcba)).status).toBe(400);
    expect((await log({ staffIds: [c1], day: "2099-01-01", minutes: 20, kind: "individual", mode: "remote" }, bcba)).status).toBe(400);
    expect((await log({ staffIds: [c1], day: today, minutes: 2, kind: "individual", mode: "remote" }, bcba)).status).toBe(400);

    // A consultant and billing neither log nor read it.
    expect((await log({ staffIds: [c2], day: today, minutes: 20, kind: "individual", mode: "remote" }, consultantOnly)).status).toBe(403);
    expect((await call("/reports/supervision", { headers: as(consultantOnly) })).status).toBe(403);
    expect((await call("/reports/supervision", { headers: as(billing) })).status).toBe(403);

    const [entry] = await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute<{ detail: Record<string, unknown>; client_id: string | null }>(sql`select detail, client_id from app.audit_events where entity = 'supervision' and entity_id = ${made.id}`),
    );
    expect(entry).toEqual({ detail: { people: 1, minutes: 20, kind: "individual", mode: "in_person" }, client_id: clientId });
  });

  it("SUP-01 the client observed and the notes follow the client's scope", async () => {
    // The second BCBA does not see the first one's client, so cannot name them.
    expect((await log({ staffIds: [c3], day: today, minutes: 30, kind: "individual", mode: "in_person", clientId }, bcba2)).status).toBe(400);
    // The office can; the second BCBA then reads the minutes they led, without the client or the notes.
    const made = (await (await log({ supervisorId: bcba2, staffIds: [c3], day: today, minutes: 30, kind: "individual", mode: "in_person", clientId, notes: "Observed at home." }, "")).json()) as Supervision;
    const r = await get<SupervisionReport>("/reports/supervision", as(bcba2));
    expect(r.rows.map((x) => x.person.id)).toEqual([c3]);
    expect(r.rows[0]).toMatchObject({ minutes: 30, meetings: 1 });
    expect(r.logs.find((x) => x.id === made.id)).toMatchObject({ client: null, notes: null, canChange: true });
    // The first BCBA does not see a supervision for someone outside their team.
    expect((await get<SupervisionReport>("/reports/supervision", as(bcba))).logs.some((x) => x.id === made.id)).toBe(false);
    // Changing it keeps the note the second BCBA cannot see.
    expect((await send(`/supervision/${made.id}`, "PATCH", { staffIds: [c3], day: today, minutes: 40, kind: "individual", mode: "remote" }, as(bcba2))).status).toBe(200);
    const kept = await withTenant(t.app.db, { tenantId }, (tx) => tx.execute<{ notes: string }>(sql`select notes from app.supervision_notes where supervision_id = ${made.id}`));
    expect(kept).toEqual([{ notes: "Observed at home." }]);
  });

  it("SUP-02 Owner and Operations set the target; it changes each month's result", async () => {
    expect((await send("/settings/supervision", "PATCH", { percent: 10, meetings: 3 }, as(bcba))).status).toBe(403);
    expect((await send("/settings/supervision", "PATCH", { percent: 0, meetings: 3 })).status).toBe(400);
    expect((await send("/settings/supervision", "PATCH", { percent: 5.55, meetings: 3 })).status).toBe(400);
    const res = await send("/settings/supervision", "PATCH", { percent: 10, meetings: 3 });
    expect(await res.json()).toEqual({ percent: 10, meetings: 3 });
    expect(await get<object>("/settings/supervision")).toEqual({ percent: 10, meetings: 3 });
    const r = await get<SupervisionReport>("/reports/supervision?team=me", as(bcba));
    expect(r.rows.find((x) => x.person.id === c1)).toMatchObject({ targetMinutes: 60, state: "short" });
    await send("/settings/supervision", "PATCH", { percent: 5, meetings: 2 });
  });

  it("SUP-01 only the supervisor who led it, Owner or Operations change or remove it", async () => {
    const made = (await (await log({ staffIds: [c2], day: today, minutes: 25, kind: "individual", mode: "remote" }, bcba)).json()) as Supervision;
    // The second BCBA does not see it; another agency finds nothing.
    expect((await send(`/supervision/${made.id}`, "PATCH", { staffIds: [c2], day: today, minutes: 30, kind: "individual", mode: "remote" }, as(bcba2))).status).toBe(404);
    expect((await send(`/supervision/${made.id}`, "DELETE", undefined, {}, "app.tk.localhost")).status).toBe(404);
    expect((await send(`/supervision/${made.id}`, "PATCH", { staffIds: [c2], day: today, minutes: 30, kind: "individual", mode: "remote" })).status).toBe(200);
    expect((await send(`/supervision/${made.id}`, "DELETE", undefined, as(bcba))).status).toBe(204);
    const gone = await withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`select 1 from app.supervisions where id = ${made.id}`));
    expect(gone).toHaveLength(0);
    const [entry] = await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute<{ detail: Record<string, unknown> }>(sql`select detail from app.audit_events where entity = 'supervision' and entity_id = ${made.id} order by at desc limit 1`),
    );
    expect(entry!.detail).toEqual({ removed: true, people: 1, minutes: 30 });
  });

  it("SUP-03 a consultant reads their own month and the supervision they were in, the client and notes only for a client they see (D-85)", async () => {
    const month = today.slice(0, 7);
    const office = await get<SupervisionReport>("/reports/supervision");
    const row = office.rows.find((x) => x.person.id === c1)!;
    const mine = await get<MySupervision>("/me/supervision", as(c1));
    expect(mine).toMatchObject({ needed: true, month, target: { percent: 5, meetings: 2 }, supervisor: { id: bcba, name: "Sup Bcba" } });
    expect(mine.months).toHaveLength(REPORT_MONTHS);
    // The same numbers the office reads in the Supervision report.
    expect(mine.months[0]).toEqual({ month, hours: row.hours, minutes: row.minutes, targetMinutes: row.targetMinutes, share: row.share, meetings: row.meetings, state: row.state });
    // Only the supervision they were in, and never who else was there.
    const theirs = office.logs.filter((x) => x.people.some((p) => p.id === c1)).map((x) => x.id);
    expect(mine.entries.map((x) => x.id).sort()).toEqual(theirs.sort());
    expect(mine.entries.some((x) => "people" in x)).toBe(false);
    // Sup One has a visit with the client, so reads who was observed and the notes.
    expect(mine.entries.find((x) => x.notes === "Watched prompting fade.")).toMatchObject({ kind: "individual", minutes: 20, supervisor: { id: bcba, name: "Sup Bcba" }, client: { id: clientId } });
    // Sup Three does not see the client: the minutes count, the client and the notes stay hidden.
    const three = await get<MySupervision>("/me/supervision", as(c3));
    expect(three.months[0]).toMatchObject({ minutes: 40, meetings: 1, state: "no_hours" });
    expect(three.entries).toHaveLength(1);
    expect(three.entries[0]).toMatchObject({ minutes: 40, client: null, notes: null });

    // An earlier month in the list opens; anything else is this month.
    const before = await get<MySupervision>(`/me/supervision?month=${mine.months[1]!.month}`, as(c1));
    expect(before.month).toBe(mine.months[1]!.month);
    expect(before.entries).toEqual([]);
    expect((await get<MySupervision>("/me/supervision?month=1999-01", as(c1))).month).toBe(month);
    // Someone without the Consultant role has no target to meet.
    expect((await get<MySupervision>("/me/supervision", as(billing))).needed).toBe(false);

    // Reading a client or notes is audited, with counts only.
    const [seen] = await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute<{ detail: Record<string, unknown>; client_id: string | null }>(sql`select detail, client_id from app.audit_events where entity = 'supervision' and action = 'view' and actor_id = ${c1} order by at desc limit 1`),
    );
    expect(seen).toEqual({ detail: { list: "mine", month, shown: 1 }, client_id: null });
  });

  it("SUP-03 a month still running reads on track while the minutes reach the share so far, behind when not; an ended one short", () => {
    expect(mySupervisionState("met", 40, 30, false)).toBe("met");
    expect(mySupervisionState("no_hours", 0, 0, false)).toBe("no_hours");
    expect(mySupervisionState("short", 30, 30, false)).toBe("on_track");
    expect(mySupervisionState("short", 29, 30, false)).toBe("behind");
    expect(mySupervisionState("short", 30, 30, true)).toBe("short");
  });
});
