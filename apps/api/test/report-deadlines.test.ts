// RPT-01 to RPT-04 (D-69): clinical report schedules, due reports met by final
// plans, the agency's alert days, and the Reports due report. Synthetic people only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import type { ClientDetail, ClientReportDeadlines, MyReportsDue, PlanDetail, RegionalCenterSummary, ReportAlertSettings, ReportDeadlinesReport, StaffDetail } from "@tendline/contracts";
import { createApp } from "../src/app.ts";

let t: TestDatabase;
const host = "app.demo.localhost";
const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true });
const call = (path: string, init?: RequestInit) =>
  app().request(`http://x/api/v1${path}`, { ...init, headers: { host, "content-type": "application/json", ...init?.headers } });
const send = (path: string, method: string, body?: object, headers: Record<string, string> = {}) =>
  call(path, { method, headers, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
const get = async <T>(path: string, headers: Record<string, string> = {}) => (await call(path, { headers })).json() as Promise<T>;
const message = async (res: Response) => ((await res.json()) as { error: { message: string } }).error.message;
const as = (id: string) => ({ "x-tendline-dev-staff": id });

let tenantId: string;
let center: string;
let writer: string;
let lead: string;
let otherBcba: string;
let consultant: string;
let billing: string;
let clientId: string;
let template: string;

const person = async (name: string, roles: string[]) =>
  ((await (await send("/staff", "POST", { name, email: `${name.toLowerCase().replace(/ /g, ".")}@demo.example.test`, roles, title: roles[0] })).json()) as StaffDetail).id;
const client = async (first: string, uci: string) =>
  ((await (await send("/clients", "POST", { firstName: first, lastName: "Fixture", dob: "2012-05-05", regionalCenterId: center, services: ["fbs"], uci, bcbaId: writer })).json()) as ClientDetail).id;
/** The agency's day, `days` from today. */
const agencyDay = async (days: number) =>
  (await withTenant(t.app.db, { tenantId }, (tx) => tx.execute<{ d: string }>(sql`select (current_date + ${days}::int)::text as d`)))[0]!.d;

/** A progress report for the client, written and signed by the writer, so it is final. */
async function finalReport(forClient: string): Promise<string> {
  const plan = (await (await send("/plans", "POST", { clientId: forClient, type: "progress_report" }, as(writer))).json()) as PlanDetail;
  await send(`/plans/${plan.id}`, "PATCH", { key: "summary", value: "Steady progress on every goal." }, as(writer));
  await send(`/plans/${plan.id}`, "PATCH", { key: "goal_progress", value: [{ label: "Asks for a break", detail: "4 of 5 chances" }] }, as(writer));
  const sent = (await (await send(`/plans/${plan.id}/send`, "POST", {}, as(writer))).json()) as PlanDetail;
  for (const s of sent.signers) await send(`/plans/${plan.id}/signers/${s.id}/sign`, "POST", { method: "in_app", signedOn: await agencyDay(0) }, as(writer));
  expect((await get<PlanDetail>(`/plans/${plan.id}`)).status).toBe("final");
  return plan.id;
}

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({
    ownerUrl: t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner"),
    tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)),
    withLocalDomains: true,
  });
  tenantId = (await resolveTenant(t.app.db, host))!.tenantId;
  center = (await get<{ items: RegionalCenterSummary[] }>("/settings/regional-centers")).items[0]!.id;
  lead = await person("Rpt Lead", ["bcba"]);
  writer = await person("Rpt Writer", ["bcba"]);
  otherBcba = await person("Rpt Other", ["bcba"]);
  consultant = await person("Rpt Consultant", ["consultant"]);
  billing = await person("Rpt Billing", ["billing"]);
  await withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`update app.staff set supervisor_id = ${lead} where id = ${writer}`));
  clientId = await client("Rpt", "7400001");
  template = (await withTenant(t.app.db, { tenantId }, (tx) => tx.execute<{ id: string }>(sql`select id from app.plan_templates where type = 'progress_report'`)))[0]!.id;
});
afterAll(async () => {
  await t?.drop();
});

describe("report schedules (RPT-01, RPT-02)", () => {
  it("RPT-01 schedules a report on a client, checks what is sent, and allows one schedule per kind", async () => {
    const path = `/clients/${clientId}/report-deadlines`;
    const empty = await get<ClientReportDeadlines>(path);
    expect(empty.items).toEqual([]);
    expect(empty.kinds.map((k) => k.type)).toContain("progress_report");
    expect(empty.writers.map((w) => w.id)).toEqual(expect.arrayContaining([writer, lead]));
    expect(empty.writers.map((w) => w.id)).not.toContain(consultant);

    const firstDue = await agencyDay(40);
    expect(await message(await send(path, "POST", { templateId: template, writerId: writer, firstDue, everyMonths: 13 }))).toBe("Choose how often: every 1 to 12 months, or once");
    expect(await message(await send(path, "POST", { templateId: template, writerId: consultant, firstDue, everyMonths: 3 }))).toBe("Choose someone who writes plans");
    const res = await send(path, "POST", { templateId: template, writerId: writer, firstDue, everyMonths: 3 });
    expect(res.status).toBe(201);
    const made = (await res.json()) as ClientReportDeadlines;
    expect(made.items).toHaveLength(1);
    expect(made.items[0]).toMatchObject({ kind: { type: "progress_report" }, writer: { id: writer }, firstDue, everyMonths: 3 });
    expect(made.items[0]!.next).toMatchObject({ dueOn: firstDue, state: "not_started", metOn: null, planId: null });
    expect(made.kinds.map((k) => k.type)).not.toContain("progress_report");
    expect(await message(await send(path, "POST", { templateId: template, writerId: writer, firstDue, everyMonths: 3 }))).toBe(
      "This individual already has a schedule for that report. Change it instead",
    );
  });

  it("RPT-01 follows the client's scope and the role's rights (PLAT-01)", async () => {
    const path = `/clients/${clientId}/report-deadlines`;
    // The client's own BCBA reads and writes; another BCBA does not see the client; a consultant and Billing have no access.
    expect((await call(path, { headers: as(writer) })).status).toBe(200);
    expect((await call(path, { headers: as(otherBcba) })).status).toBe(404);
    expect((await call(path, { headers: as(consultant) })).status).toBe(403);
    expect((await call(path, { headers: as(billing) })).status).toBe(403);
  });

  it("RPT-02 is in progress while a plan of its kind is written, met when it is final, and makes the next report", async () => {
    const path = `/clients/${clientId}/report-deadlines`;
    const draft = (await (await send("/plans", "POST", { clientId, type: "progress_report" }, as(writer))).json()) as PlanDetail;
    expect((await get<ClientReportDeadlines>(path)).items[0]!.next).toMatchObject({ state: "in_progress", planId: draft.id });
    // The writer finishes that draft: fill, send, sign.
    await send(`/plans/${draft.id}`, "PATCH", { key: "summary", value: "On track." }, as(writer));
    await send(`/plans/${draft.id}`, "PATCH", { key: "goal_progress", value: [{ label: "Waits for a turn", detail: "3 of 5" }] }, as(writer));
    const sent = (await (await send(`/plans/${draft.id}/send`, "POST", {}, as(writer))).json()) as PlanDetail;
    for (const s of sent.signers) await send(`/plans/${draft.id}/signers/${s.id}/sign`, "POST", { method: "in_app", signedOn: await agencyDay(0) }, as(writer));

    const after = await get<ClientReportDeadlines>(path);
    const firstDue = after.items[0]!.firstDue;
    const met = after.history.find((d) => d.dueOn === firstDue)!;
    expect(met).toMatchObject({ state: "met", metOn: await agencyDay(0), planId: draft.id });
    // Three months after the first due day, not after the day it was met.
    const next = after.items[0]!.next!;
    const [y, m, d] = firstDue.split("-").map(Number) as [number, number, number];
    // A day the later month lacks (Jan 31 to April) is that month's last day, as Postgres adds months.
    const lastOfMonth = new Date(Date.UTC(y, m - 1 + 4, 0)).getUTCDate();
    const expected = new Date(Date.UTC(y, m - 1 + 3, Math.min(d, lastOfMonth))).toISOString().slice(0, 10);
    expect(next).toMatchObject({ dueOn: expected, state: "not_started", planId: null });
  });

  it("RPT-02 a report past its day is late, and met late when its plan is made final afterwards", async () => {
    const late = await client("Late", "7400002");
    const path = `/clients/${late}/report-deadlines`;
    await send(path, "POST", { templateId: template, writerId: writer, firstDue: await agencyDay(-5), everyMonths: null });
    expect((await get<ClientReportDeadlines>(path)).items[0]!.next).toMatchObject({ state: "late" });
    await finalReport(late);
    const after = await get<ClientReportDeadlines>(path);
    // Due once: no next report, and the one made is met late.
    expect(after.items[0]!.next).toBeNull();
    expect(after.history).toHaveLength(1);
    expect(after.history[0]).toMatchObject({ state: "met_late" });
  });

  it("RPT-01 changes the writer and how often, and stopping takes off reports not yet due", async () => {
    const changing = await client("Change", "7400003");
    const path = `/clients/${changing}/report-deadlines`;
    const made = (await (await send(path, "POST", { templateId: template, writerId: writer, firstDue: await agencyDay(20), everyMonths: 6 })).json()) as ClientReportDeadlines;
    const id = made.items[0]!.id;
    expect((await call(`/report-deadlines/${id}`, { method: "PATCH", headers: as(consultant), body: JSON.stringify({ writerId: lead, everyMonths: 3 }) })).status).toBe(403);
    const changed = (await (await send(`/report-deadlines/${id}`, "PATCH", { writerId: lead, everyMonths: 3 })).json()) as ClientReportDeadlines;
    expect(changed.items[0]).toMatchObject({ writer: { id: lead }, everyMonths: 3 });
    const stopped = (await (await send(`/report-deadlines/${id}/stop`, "POST")).json()) as ClientReportDeadlines;
    expect(stopped.items).toEqual([]);
    expect(stopped.history).toEqual([]);
    expect(stopped.kinds.map((k) => k.type)).toContain("progress_report");
    expect((await send(`/report-deadlines/${id}/stop`, "POST")).status).toBe(404);
    const audited = await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute<{ action: string; detail: Record<string, unknown> }>(sql`select action, detail from app.audit_events where entity = 'report_deadline' and entity_id = ${id} order by at`),
    );
    expect(audited.map((a) => a.action)).toEqual(["create", "update", "update"]);
    expect(JSON.stringify(audited)).not.toContain("Change");
  });
});

describe("report alert days (RPT-03)", () => {
  it("RPT-03 keeps 60 and 30 days, and takes up to 4 more days from 1 to 120", async () => {
    expect(await get<ReportAlertSettings>("/settings/report-alerts")).toEqual({ fixed: [60, 30], extra: [] });
    expect((await send("/settings/report-alerts", "PATCH", { extra: [0] })).status).toBe(400);
    expect((await send("/settings/report-alerts", "PATCH", { extra: [1, 2, 3, 4, 5] })).status).toBe(400);
    expect((await call("/settings/report-alerts", { method: "PATCH", headers: as(writer), body: JSON.stringify({ extra: [14] }) })).status).toBe(403);
    const saved = (await (await send("/settings/report-alerts", "PATCH", { extra: [14, 30, 90, 14] })).json()) as ReportAlertSettings;
    expect(saved).toEqual({ fixed: [60, 30], extra: [90, 14] });
  });
});

describe("reports due (RPT-04)", () => {
  it("RPT-04 lists each person's own next reports for Today", async () => {
    const mine = await get<MyReportsDue>("/me/reports-due", as(writer));
    expect(mine.total).toBe(1);
    expect(mine.items[0]).toMatchObject({ client: { id: clientId }, state: "not_started" });
    expect((await get<MyReportsDue>("/me/reports-due", as(lead))).total).toBe(0);
  });

  it("RPT-04 the report lists what is not met and each writer's on-time count, for the reader's team only", async () => {
    const report = await get<ReportDeadlinesReport>("/reports/deadlines");
    expect(report.open.map((d) => d.client.id)).toEqual([clientId]);
    // The met-late report was due this month or last; the on-time one 40 days out may be next month.
    const all = report.byWriter.find((w) => w.writer.id === writer);
    if (all) expect(all.due).toBe(all.onTime + all.late + all.open);
    // The writer sees their own. A lead sees a team writer's reports only for clients in their own scope (CLIENT-01): none here.
    // Another BCBA sees nothing; Billing may not open it.
    expect((await get<ReportDeadlinesReport>("/reports/deadlines", as(writer))).open).toHaveLength(1);
    expect((await get<ReportDeadlinesReport>("/reports/deadlines", as(lead))).open).toEqual([]);
    expect((await get<ReportDeadlinesReport>("/reports/deadlines", as(otherBcba))).open).toEqual([]);
    expect((await call("/reports/deadlines", { headers: as(billing) })).status).toBe(403);
    // The month holding the late report counts it as late.
    const lateMonth = (await agencyDay(-5)).slice(0, 7);
    const then = await get<ReportDeadlinesReport>(`/reports/deadlines?month=${lateMonth}&writer=${writer}`);
    expect(then.writer).toEqual({ id: writer, name: "Rpt Writer" });
    expect(then.byWriter.find((w) => w.writer.id === writer)!.late).toBeGreaterThanOrEqual(1);
    const seen = await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute<{ detail: Record<string, unknown> }>(sql`select detail from app.audit_events where entity = 'report' and detail->>'report' = 'deadlines'`),
    );
    expect(seen.length).toBeGreaterThanOrEqual(4);
  });
});
