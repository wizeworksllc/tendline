// DASH-05: the reports the signed-in person gets an email about. Each person
// sees and changes only their own (row-level security, own_rows).
import { Hono, type Context } from "hono";
import { and, asc, eq } from "drizzle-orm";
import { auditEvents, reportSchedules, withTenant, type Db, type Tx } from "@tendline/db";
import { REPORTS, type ReportSchedules } from "@tendline/contracts";
import { audit } from "./audit.ts";
import { fail, zoneOf, type Env } from "./http.ts";
import { parseReportSchedule } from "./parse.ts";

async function schedulesOf(tx: Tx, me: string): Promise<ReportSchedules> {
  const items = await tx
    .select({ report: reportSchedules.report, every: reportSchedules.every })
    .from(reportSchedules)
    .where(eq(reportSchedules.staffId, me))
    .orderBy(asc(reportSchedules.report));
  return { items };
}

export function reportScheduleRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);

  r.get("/report-schedules", async (c) => {
    const me = c.var.userId;
    if (!me) return c.json({ items: [] } satisfies ReportSchedules);
    return c.json(await inTenant(c, (tx) => schedulesOf(tx, me)));
  });

  // PUT /me/report-schedules/:report { every }: start, change or (every: null) stop the email.
  r.put("/report-schedules/:report", async (c) => {
    const report = REPORTS.find((x) => x === c.req.param("report"));
    if (!report) return fail(c, 404, "NOT_FOUND", "No report with that name");
    const me = c.var.userId;
    if (!me) return fail(c, 403, "FORBIDDEN", "Sign in to have a report emailed to you");
    const { every } = parseReportSchedule(await c.req.json().catch(() => null));
    const body = await inTenant(c, async (tx) => {
      if (every === null) {
        await tx.delete(reportSchedules).where(and(eq(reportSchedules.staffId, me), eq(reportSchedules.report, report)));
      } else {
        await tx
          .insert(reportSchedules)
          .values({ staffId: me, report, every })
          .onConflictDoUpdate({ target: [reportSchedules.tenantId, reportSchedules.staffId, reportSchedules.report], set: { every } });
      }
      await tx.insert(auditEvents).values(audit(c, "update", "report", null, null, { report, emailEvery: every }));
      return schedulesOf(tx, me);
    });
    return c.json(body);
  });

  return r;
}
