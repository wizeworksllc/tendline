// Local development only: synthetic clinical report schedules (RPT-01 to
// RPT-04), so the client Plans tab, the Reports due report and Today have rows.
// Each schedule's first report opened six months before it is due, so the
// seeded final plans meet some of them (on time or late), some are being
// written, some are late and the rest are still to come.
import { and, eq, isNotNull, sql } from "drizzle-orm";
import type { Tx } from "../client.ts";
import { settleReportsDue } from "../reports-due.ts";
import { clients, planTemplates, reportDeadlines, reportsDue } from "../schema.ts";
import { random } from "./random.ts";

export async function seedReportDeadlines(tx: Tx, slug: string): Promise<number> {
  const [had] = await tx.select({ id: reportDeadlines.id }).from(reportDeadlines).limit(1);
  if (had) return 0;
  const templates = await tx.select({ id: planTemplates.id, type: planTemplates.type }).from(planTemplates);
  const progress = templates.find((t) => t.type === "progress_report");
  const assessment = templates.find((t) => t.type === "assessment");
  if (!progress && !assessment) return 0;
  const r = random(`${slug}:report-deadlines`);
  const people = await tx
    .select({ id: clients.id, bcbaId: clients.bcbaId })
    .from(clients)
    .where(and(eq(clients.status, "active"), isNotNull(clients.bcbaId)));
  const [row] = await tx.execute<{ today: string }>(sql`select current_date::text as today`);
  const today = row!.today;
  const day = (offset: number) => new Date(Date.parse(`${today}T00:00:00Z`) + offset * 86_400_000).toISOString().slice(0, 10);
  let made = 0;
  for (const c of people) {
    const plan: { templateId: string; every: number | null; offset: number }[] = [];
    // Most clients have a progress report every 6 months; a few every 3.
    if (progress && r.next() < 0.7) plan.push({ templateId: progress.id, every: r.next() < 0.8 ? 6 : 3, offset: r.int(-45, 150) });
    // Some have a one-time assessment coming up.
    if (assessment && r.next() < 0.25) plan.push({ templateId: assessment.id, every: null, offset: r.int(-20, 90) });
    for (const p of plan) {
      const firstDue = day(p.offset);
      const [s] = await tx
        .insert(reportDeadlines)
        .values({ clientId: c.id, templateId: p.templateId, writerId: c.bcbaId!, firstDue, everyMonths: p.every, createdAt: sql`${day(p.offset - 200)}::date` })
        .returning({ id: reportDeadlines.id });
      await tx.insert(reportsDue).values({ deadlineId: s!.id, clientId: c.id, dueOn: firstDue, openedAt: sql`${day(p.offset - 182)}::date` });
      made += 1;
    }
  }
  await settleReportsDue(tx);
  return made;
}
