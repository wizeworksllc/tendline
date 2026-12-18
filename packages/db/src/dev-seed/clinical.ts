// Local development only: synthetic clinical report schedules (RPT-01 to
// RPT-04) and goals with data (GOAL-01 to GOAL-05), so the client Plans tab, the Reports due report and Today have rows.
// Each schedule's first report opened six months before it is due, so the
// seeded final plans meet some of them (on time or late), some are being
// written, some are late and the rest are still to come.
import { and, eq, isNotNull, sql } from "drizzle-orm";
import type { Tx } from "../client.ts";
import { settleReportsDue } from "../reports-due.ts";
import { clients, goalChanges, goals, planTemplates, reportDeadlines, reportsDue, visitGoalData } from "../schema.ts";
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

/** Made-up goals, by method: a name, what is measured, a target and which side of it counts. */
const GOAL_IDEAS = [
  { name: "Asks for a break", measure: "Signs or says \"break\" before leaving the task", method: "count", target: 4, direction: "at_least", start: 0.5 },
  { name: "Hitting", measure: "Hits with an open or closed hand, each time", method: "rate", target: 1, direction: "at_most", start: 4 },
  { name: "Stays at the table", measure: "Minutes seated at the table during the work block", method: "duration", target: 15, direction: "at_least", start: 4 },
  { name: "Follows one-step directions", measure: "Does it within 10 seconds of the first ask", method: "trials", target: 80, direction: "at_least", start: 35 },
  { name: "Waits for a turn", measure: "Waits without grabbing while another person takes a turn", method: "trials", target: 70, direction: "at_least", start: 25 },
  { name: "Elopement", measure: "Leaves the room or yard without an adult", method: "count", target: 0, direction: "at_most", start: 3 },
] as const;

/**
 * Local development only: synthetic goals (GOAL-01 to GOAL-05) for the active
 * clients with a BCBA, and goal data on their past visits of the goal's
 * service, moving from a made-up start toward the target with some noise. One
 * goal in a few has its target raised partway, so the chart shows a change.
 */
export async function seedGoals(tx: Tx, slug: string): Promise<number> {
  const [had] = await tx.select({ id: goals.id }).from(goals).limit(1);
  if (had) return 0;
  const r = random(`${slug}:goals`);
  const people = await tx
    .select({ id: clients.id, bcbaId: clients.bcbaId, services: clients.services })
    .from(clients)
    .where(and(eq(clients.status, "active"), isNotNull(clients.bcbaId)));
  let made = 0;
  let anyRaised = false;
  for (const c of people) {
    const service = (["fbs", "consulting"] as const).find((s) => c.services.includes(s));
    if (!service || r.next() < 0.2) continue;
    // The visits of this service, oldest first, that ran: their goal data is what the chart draws.
    const past = await tx.execute<{ id: string; on: string; status: string; minutes: number | null }>(sql`
      select v.id, coalesce(v.check_in_at, v.scheduled_start)::date::text as on, v.status,
        round(extract(epoch from (v.check_out_at - v.check_in_at)) / 60)::int as minutes
      from app.visits v join app.authorizations a on a.id = v.authorization_id join app.vendor_services s on s.id = a.vendor_service_id
      where v.client_id = ${c.id} and s.kind = ${service} and v.check_in_at is not null and v.status not in ('cancelled', 'missed')
      order by v.check_in_at`);
    const ideas = [...GOAL_IDEAS].sort(() => r.next() - 0.5).slice(0, r.int(1, 3));
    for (const idea of ideas) {
      // The first such goal always has its target raised, so dev always shows a change on a chart.
      const raisable = idea.direction === "at_least" && idea.method !== "trials";
      const raised = raisable && (!anyRaised || r.next() < 0.35);
      if (raised) anyRaised = true;
      const first = raised ? Math.max(1, Math.round(idea.target * 0.6)) : idea.target;
      const started = past[0]?.on ?? null;
      const [g] = await tx
        .insert(goals)
        .values({
          clientId: c.id,
          name: idea.name,
          measure: idea.measure,
          method: idea.method,
          service,
          target: idea.target,
          direction: idea.direction,
          metAfter: 3,
          createdBy: c.bcbaId,
          updatedBy: c.bcbaId,
          createdAt: started ? sql`${started}::date - 3` : sql`now()`,
        })
        .returning({ id: goals.id });
      await tx.insert(goalChanges).values({ goalId: g!.id, kind: "added", target: first, byId: c.bcbaId, at: started ? sql`${started}::date - 3` : sql`now()` });
      const n = past.length;
      for (const [i, v] of past.entries()) {
        // Values move from the start toward a little past the target, with noise.
        const goalAt = idea.start + (idea.target - idea.start) * Math.min(1.15, (i + 1) / Math.max(4, n * 0.8));
        const value = Math.max(0, goalAt + (r.next() - 0.5) * Math.max(1, Math.abs(idea.target - idea.start)) * 0.35);
        const minutes = v.minutes ?? 60;
        const data =
          idea.method === "count"
            ? { count: Math.round(value) }
            : idea.method === "rate"
              ? { count: Math.round((value * minutes) / 60) }
              : idea.method === "duration"
                ? { seconds: Math.round(value * 60) }
                : (() => {
                    const trials = r.int(8, 12);
                    const correct = Math.min(trials, Math.round((Math.min(100, value) / 100) * trials));
                    return { correct, incorrect: trials - correct };
                  })();
        await tx.insert(visitGoalData).values({ visitId: v.id, goalId: g!.id, ...data });
      }
      if (raised) {
        // Halfway through its visits, or today when it has too few to split.
        const mid = n > 1 ? past[Math.floor(n / 2)]!.on : null;
        await tx.insert(goalChanges).values({ goalId: g!.id, kind: "target", target: idea.target, byId: c.bcbaId, at: mid ? sql`${mid}::date` : sql`now()` });
      }
      made += 1;
    }
  }
  return made;
}
