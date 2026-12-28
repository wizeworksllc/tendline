// RPT-01 to RPT-04 (D-69): clinical report deadlines. A schedule on a client
// names a plan template (a progress report, an assessment), who writes it, the
// first due day and how often it repeats. Each due report is met when a plan of
// that template's type for the client is made final; meeting one makes the next.
// Due days are calendar days (D-26), and "late" is on the agency's calendar.
// Every row names a client, so row-level security narrows it to the reader's
// clients (0031), and reads and changes are audited without client details.
import { Hono, type Context } from "hono";
import { and, eq, isNull, sql, type SQL } from "drizzle-orm";
import { agencySettings, auditEvents, planTemplates, reportDeadlines, reportsDue, settleReportsDue, staff, withTenant, type Db, type Tx } from "@tendline/db";
import {
  REPORT_ALERT_DAYS,
  REPORT_EVERY_MONTHS_MAX,
  REPORT_EXTRA_ALERT_DAYS,
  roleCan,
  type ClientReportDeadlines,
  type MyReportsDue,
  type PlanType,
  type ReportAlertSettings,
  type ReportDeadline,
  type ReportDeadlineInput,
  type ReportDeadlinesReport,
  type ReportDue,
  type ReportDueState,
  type ReportsOnTimeRow,
  type StaffRole,
} from "@tendline/contracts";
import { audit } from "./audit.ts";
import { type Env, fail, UUID, zoneOf } from "./http.ts";
import { asBody, id, Invalid, isoDate } from "./parse.ts";
import { reportMonth } from "./reports.ts";

/** How many due reports the person's own list on Today carries. */
const MINE_SHOWN = 3;
/** How many past reports a client's record lists. */
const HISTORY_SHOWN = 24;

type DueRow = {
  id: string;
  deadline_id: string;
  client_id: string;
  first_name: string;
  last_name: string;
  kind_id: string;
  kind_type: PlanType;
  kind_name: string;
  writer_id: string;
  writer_name: string;
  due_on: string;
  state: ReportDueState;
  met_on: string | null;
  plan_id: string | null;
};

/**
 * Due reports with what each needs on screen, under `where`. A report is in
 * progress while a plan of its kind is being written or signed; it is late once
 * its day has passed on the agency's calendar (the session's TimeZone).
 */
function dueRows(tx: Tx, where: SQL, order: SQL = sql`d.due_on`, limit?: number) {
  return tx.execute<DueRow>(sql`
    select d.id, d.deadline_id, d.client_id, c.first_name, c.last_name,
      t.id as kind_id, t.type as kind_type, t.name as kind_name, w.id as writer_id, w.name as writer_name,
      d.due_on::text as due_on,
      case
        when d.met_at is not null then case when d.met_at::date <= d.due_on then 'met' else 'met_late' end
        when d.due_on < current_date then 'late'
        when open_plan.id is not null then 'in_progress'
        else 'not_started'
      end as state,
      to_char(d.met_at, 'YYYY-MM-DD') as met_on,
      coalesce(d.met_plan_id, open_plan.id) as plan_id
    from app.reports_due d
    join app.report_deadlines s on s.id = d.deadline_id
    join app.plan_templates t on t.id = s.template_id
    join app.clients c on c.id = d.client_id
    join app.staff w on w.id = s.writer_id
    left join lateral (
      select p.id from app.plans p
      where d.met_at is null and p.client_id = d.client_id and p.type = t.type and p.status in ('draft', 'signing')
      limit 1
    ) open_plan on true
    where ${where}
    order by ${order}
    ${limit ? sql`limit ${limit}` : sql``}`);
}

const dueOut = (r: DueRow): ReportDue => ({
  id: r.id,
  scheduleId: r.deadline_id,
  client: { id: r.client_id, firstName: r.first_name, lastName: r.last_name },
  kind: { id: r.kind_id, type: r.kind_type, name: r.kind_name },
  writer: { id: r.writer_id, name: r.writer_name },
  dueOn: r.due_on,
  state: r.state,
  metOn: r.met_on,
  planId: r.plan_id,
});

/** RPT-01: who may write a report: active staff whose roles write plans. */
async function writersOf(tx: Tx): Promise<{ id: string; name: string; roles: StaffRole[] }[]> {
  const people = await tx.select({ id: staff.id, name: staff.name, roles: staff.roles }).from(staff).where(eq(staff.active, true)).orderBy(staff.name);
  return people.filter((p) => roleCan(p.roles, "plans", "write"));
}

async function clientDeadlines(tx: Tx, clientId: string): Promise<ClientReportDeadlines> {
  const schedules = await tx
    .select({ s: reportDeadlines, t: { id: planTemplates.id, type: planTemplates.type, name: planTemplates.name }, writer: { id: staff.id, name: staff.name } })
    .from(reportDeadlines)
    .innerJoin(planTemplates, eq(planTemplates.id, reportDeadlines.templateId))
    .innerJoin(staff, eq(staff.id, reportDeadlines.writerId))
    .where(and(eq(reportDeadlines.clientId, clientId), isNull(reportDeadlines.endedAt)))
    .orderBy(planTemplates.name);
  const rows = (await dueRows(tx, sql`d.client_id = ${clientId} and s.ended_at is null`, sql`d.due_on desc`, HISTORY_SHOWN)).map(dueOut);
  const items: ReportDeadline[] = schedules.map((x) => ({
    id: x.s.id,
    kind: x.t,
    writer: x.writer,
    firstDue: x.s.firstDue,
    everyMonths: x.s.everyMonths,
    next: rows.filter((d) => d.scheduleId === x.s.id && d.metOn === null).at(-1) ?? null,
  }));
  const templates = await tx.select({ id: planTemplates.id, type: planTemplates.type, name: planTemplates.name }).from(planTemplates).orderBy(planTemplates.name);
  const taken = new Set(schedules.map((x) => x.t.id));
  return {
    items,
    history: rows,
    writers: (await writersOf(tx)).map(({ id, name }) => ({ id, name })),
    kinds: templates.filter((t) => !taken.has(t.id)),
  };
}

function parseDeadline(raw: unknown, partial: boolean): Partial<ReportDeadlineInput> {
  const b = asBody(raw);
  const every = b.everyMonths;
  if (every !== null && (typeof every !== "number" || !Number.isInteger(every) || every < 1 || every > REPORT_EVERY_MONTHS_MAX)) {
    throw new Invalid(`Choose how often: every 1 to ${REPORT_EVERY_MONTHS_MAX} months, or once`);
  }
  const out: Partial<ReportDeadlineInput> = { writerId: id(b.writerId, "person who writes it"), everyMonths: every };
  if (!partial) {
    out.templateId = id(b.templateId, "kind of report");
    out.firstDue = isoDate(b.firstDue, "The first due date");
  }
  return out;
}

/** The writers a reader sees reports of: everyone for an Owner or Operations, else their own and their team's. */
export const teamOf = (roles: readonly StaffRole[], me: string | null): SQL =>
  roles.includes("owner") || roles.includes("operations")
    ? sql`true`
    : me
      ? sql`(s.writer_id = ${me} or w.supervisor_id = ${me})`
      : sql`false`;

/** RPT-03: the agency's own alert days, largest first. */
async function extraAlertDays(tx: Tx): Promise<number[]> {
  const [row] = await tx.select({ days: agencySettings.reportAlertDays }).from(agencySettings);
  return [...(row?.days ?? [])].sort((a, b) => b - a);
}

function parseAlertDays(raw: unknown): number[] {
  const days = asBody(raw).extra;
  const [min, max] = REPORT_EXTRA_ALERT_DAYS.range;
  if (!Array.isArray(days) || days.length > REPORT_EXTRA_ALERT_DAYS.max) throw new Invalid(`Add at most ${REPORT_EXTRA_ALERT_DAYS.max} days`);
  for (const d of days) {
    if (typeof d !== "number" || !Number.isInteger(d) || d < min || d > max) throw new Invalid(`Each day must be a whole number from ${min} to ${max}`);
  }
  // The fixed days are always sent; a repeat of one is dropped.
  return [...new Set(days as number[])].filter((d) => !(REPORT_ALERT_DAYS as readonly number[]).includes(d)).sort((a, b) => b - a);
}

export function reportDeadlineRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);
  const NOT_FOUND = "No individual with that ID";

  r.get("/clients/:id/report-deadlines", async (c) => {
    const clientId = c.req.param("id");
    if (!UUID.test(clientId)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const body = await inTenant(c, async (tx) => {
      const [seen] = await tx.execute<{ id: string }>(sql`select id from app.clients where id = ${clientId}`);
      if (!seen) return null;
      await tx.insert(auditEvents).values(audit(c, "view", "report_deadline", null, clientId));
      return clientDeadlines(tx, clientId);
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // RPT-01: a new schedule. Its first report is made at once.
  r.post("/clients/:id/report-deadlines", async (c) => {
    const clientId = c.req.param("id");
    if (!UUID.test(clientId)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const input = parseDeadline(await c.req.json().catch(() => null), false) as ReportDeadlineInput;
    const body = await inTenant(c, async (tx) => {
      const [client] = await tx.execute<{ status: string }>(sql`select status from app.clients where id = ${clientId}`);
      if (!client) return null;
      if (client.status === "discharged") throw new Invalid("This individual is discharged. Reopen the record to schedule reports");
      if (!(await writersOf(tx)).some((w) => w.id === input.writerId)) throw new Invalid("Choose someone who writes plans");
      const [template] = await tx.select({ id: planTemplates.id }).from(planTemplates).where(eq(planTemplates.id, input.templateId));
      if (!template) throw new Invalid("Choose a kind of report from the plan templates");
      const [running] = await tx
        .select({ id: reportDeadlines.id })
        .from(reportDeadlines)
        .where(and(eq(reportDeadlines.clientId, clientId), eq(reportDeadlines.templateId, input.templateId), isNull(reportDeadlines.endedAt)));
      if (running) throw new Invalid("This individual already has a schedule for that report. Change it instead");
      const [made] = await tx
        .insert(reportDeadlines)
        .values({ clientId, templateId: input.templateId, writerId: input.writerId, firstDue: input.firstDue, everyMonths: input.everyMonths, createdBy: c.var.userId })
        .returning({ id: reportDeadlines.id });
      await tx.insert(reportsDue).values({ deadlineId: made!.id, clientId, dueOn: input.firstDue });
      await tx.insert(auditEvents).values(audit(c, "create", "report_deadline", made!.id, clientId, { everyMonths: input.everyMonths }));
      return clientDeadlines(tx, clientId);
    });
    return body ? c.json(body, 201) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // RPT-01: change who writes it or how often. The reports already made keep their days.
  r.patch("/report-deadlines/:id", async (c) => {
    const deadlineId = c.req.param("id");
    if (!UUID.test(deadlineId)) return fail(c, 404, "NOT_FOUND", "No schedule with that ID");
    const input = parseDeadline(await c.req.json().catch(() => null), true);
    const body = await inTenant(c, async (tx) => {
      const [s] = await tx.select().from(reportDeadlines).where(and(eq(reportDeadlines.id, deadlineId), isNull(reportDeadlines.endedAt)));
      if (!s) return null;
      if (!(await writersOf(tx)).some((w) => w.id === input.writerId)) throw new Invalid("Choose someone who writes plans");
      await tx.update(reportDeadlines).set({ writerId: input.writerId, everyMonths: input.everyMonths }).where(eq(reportDeadlines.id, deadlineId));
      // A schedule that now repeats makes its next report if the last one is met.
      await settleReportsDue(tx, s.clientId);
      await tx.insert(auditEvents).values(audit(c, "update", "report_deadline", deadlineId, s.clientId, { writer: s.writerId !== input.writerId, everyMonths: input.everyMonths }));
      return clientDeadlines(tx, s.clientId);
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", "No schedule with that ID");
  });

  // RPT-01: stop a schedule. Reports not yet due go; those met or already late stay on the record.
  r.post("/report-deadlines/:id/stop", async (c) => {
    const deadlineId = c.req.param("id");
    if (!UUID.test(deadlineId)) return fail(c, 404, "NOT_FOUND", "No schedule with that ID");
    const body = await inTenant(c, async (tx) => {
      const [s] = await tx.select().from(reportDeadlines).where(and(eq(reportDeadlines.id, deadlineId), isNull(reportDeadlines.endedAt)));
      if (!s) return null;
      await tx.execute(sql`delete from app.reports_due where deadline_id = ${deadlineId} and met_at is null and due_on >= current_date`);
      await tx.update(reportDeadlines).set({ endedAt: sql`now()`, endedBy: c.var.userId }).where(eq(reportDeadlines.id, deadlineId));
      await tx.insert(auditEvents).values(audit(c, "update", "report_deadline", deadlineId, s.clientId, { stopped: true }));
      return clientDeadlines(tx, s.clientId);
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", "No schedule with that ID");
  });

  // RPT-04: the person's own next reports, for Today.
  r.get("/me/reports-due", async (c) => {
    const me = c.var.userId;
    if (!me) return c.json({ items: [], total: 0 } satisfies MyReportsDue);
    const body = await inTenant(c, async (tx): Promise<MyReportsDue> => {
      const mine = sql`s.writer_id = ${me} and s.ended_at is null and d.met_at is null`;
      const items = (await dueRows(tx, mine, sql`d.due_on`, MINE_SHOWN)).map(dueOut);
      const [n] = await tx.execute<{ n: number }>(sql`select count(*)::int as n from app.reports_due d join app.report_deadlines s on s.id = d.deadline_id where ${mine}`);
      if (items.length) await tx.insert(auditEvents).values(audit(c, "view", "report_deadline", null, null, { list: "mine", count: items.length }));
      return { items, total: n!.n };
    });
    return c.json(body);
  });

  // RPT-04 ?month=YYYY-MM&writer=<id>: reports not met yet, and each writer's on-time rate in the month.
  r.get("/reports/deadlines", async (c) => {
    const writer = c.req.query("writer");
    const body = await inTenant(c, async (tx): Promise<ReportDeadlinesReport> => {
      const m = await reportMonth(tx, c.req.query("month"));
      const team = teamOf(c.var.roles, c.var.userId);
      const one = writer && UUID.test(writer) ? sql`s.writer_id = ${writer}` : sql`true`;
      const open = (await dueRows(tx, sql`${team} and ${one} and s.ended_at is null and d.met_at is null`)).map(dueOut);
      const month = sql`d.due_on >= ${`${m.month}-01`}::date and d.due_on < (${`${m.month}-01`}::date + interval '1 month')`;
      const rows = await tx.execute<{ writer_id: string; writer_name: string; due: number; on_time: number; late: number; open: number }>(sql`
        select w.id as writer_id, w.name as writer_name, count(*)::int as due,
          count(*) filter (where d.met_at is not null and d.met_at::date <= d.due_on)::int as on_time,
          count(*) filter (where (d.met_at is not null and d.met_at::date > d.due_on) or (d.met_at is null and d.due_on < current_date))::int as late,
          count(*) filter (where d.met_at is null and d.due_on >= current_date)::int as open
        from app.reports_due d
        join app.report_deadlines s on s.id = d.deadline_id
        join app.staff w on w.id = s.writer_id
        where ${month} and ${team}
        group by w.id, w.name
        order by w.name`);
      const byWriter: ReportsOnTimeRow[] = rows.map((x) => ({ writer: { id: x.writer_id, name: x.writer_name }, due: x.due, onTime: x.on_time, late: x.late, open: x.open }));
      const sum = (k: "due" | "onTime" | "late" | "open") => byWriter.reduce((s, x) => s + x[k], 0);
      const [named] = writer && UUID.test(writer) ? await tx.select({ id: staff.id, name: staff.name }).from(staff).where(eq(staff.id, writer)) : [];
      const format = c.req.query("export");
      await tx.insert(auditEvents).values(
        audit(c, format === "csv" ? "export" : "view", "report", null, null, { report: "deadlines", month: m.month, count: open.length, ...(format === "csv" ? { format } : {}) }),
      );
      return {
        month: m.month,
        today: m.today,
        open,
        byWriter,
        totals: { due: sum("due"), onTime: sum("onTime"), late: sum("late"), open: sum("open") },
        writer: named ?? null,
      };
    });
    return c.json(body);
  });

  // RPT-03: Settings, Reports.
  r.get("/settings/report-alerts", async (c) =>
    c.json(await inTenant(c, async (tx): Promise<ReportAlertSettings> => ({ fixed: REPORT_ALERT_DAYS, extra: await extraAlertDays(tx) }))),
  );

  r.patch("/settings/report-alerts", async (c) => {
    const extra = parseAlertDays(await c.req.json().catch(() => null));
    const body = await inTenant(c, async (tx): Promise<ReportAlertSettings> => {
      await tx
        .insert(agencySettings)
        .values({ reportAlertDays: extra, updatedBy: c.var.userId })
        .onConflictDoUpdate({ target: agencySettings.tenantId, set: { reportAlertDays: extra, updatedAt: sql`now()`, updatedBy: c.var.userId } });
      await tx.insert(auditEvents).values(audit(c, "update", "agency_settings", null, null, { reportAlertDays: extra }));
      return { fixed: REPORT_ALERT_DAYS, extra: await extraAlertDays(tx) };
    });
    return c.json(body);
  });

  return r;
}
