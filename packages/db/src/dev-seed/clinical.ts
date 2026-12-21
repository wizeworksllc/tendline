// Local development only: synthetic clinical report schedules (RPT-01 to
// RPT-04) and goals with data (GOAL-01 to GOAL-06), so the client Plans tab, the Reports due report and Today have rows.
// Each schedule's first report opened six months before it is due, so the
// seeded final plans meet some of them (on time or late), some are being
// written, some are late and the rest are still to come.
import { and, asc, eq, isNotNull, isNull, ne, sql } from "drizzle-orm";
import type { ClientService, GoalMethod } from "@tendline/contracts";
import type { Tx } from "../client.ts";
import { settleReportsDue } from "../reports-due.ts";
import { clientContacts, clients, goalChanges, goals, planTemplates, reportDeadlines, reportsDue, staff, supervisionNotes, supervisionPeople, supervisions, visitGoalData } from "../schema.ts";
import { random, type Random } from "./random.ts";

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

/** A client's visits of a service, oldest first, that ran: their goal data is what the chart draws. */
async function visitsOf(tx: Tx, clientId: string, service: ClientService) {
  return tx.execute<{ id: string; on: string; status: string; minutes: number | null }>(sql`
    select v.id, coalesce(v.check_in_at, v.scheduled_start)::date::text as on, v.status,
      round(extract(epoch from (v.check_out_at - v.check_in_at)) / 60)::int as minutes
    from app.visits v join app.authorizations a on a.id = v.authorization_id join app.vendor_services s on s.id = a.vendor_service_id
    where v.client_id = ${clientId} and s.kind = ${service} and v.check_in_at is not null and v.status not in ('cancelled', 'missed')
    order by v.check_in_at`);
}

type GoalIdea = (typeof GOAL_IDEAS)[number];

/** What a visit's goal data holds for a value of this method: a count, a count in the visit's minutes, a time, or tries. */
export function goalDataFor(r: Random, method: GoalMethod, value: number, minutes: number) {
  switch (method) {
    case "count":
      return { count: Math.round(value) };
    case "rate":
      return { count: Math.round((value * minutes) / 60) };
    case "duration":
      return { seconds: Math.round(value * 60) };
    case "trials": {
      const trials = r.int(8, 12);
      const correct = Math.min(trials, Math.round((Math.min(100, value) / 100) * trials));
      return { correct, incorrect: trials - correct };
    }
  }
}

/**
 * One made-up goal for a client, with data on each of its past visits of the
 * service, moving from the idea's start toward the target with some noise.
 * With `raised` its target starts lower and is raised halfway, so its chart
 * shows a change. Returns the goal and the days of its visits.
 */
async function addGoal(
  tx: Tx,
  r: Random,
  c: { id: string; bcbaId: string | null },
  service: ClientService,
  past: { id: string; on: string; minutes: number | null }[],
  idea: GoalIdea,
  raised: boolean,
) {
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
    await tx.insert(visitGoalData).values({ visitId: v.id, goalId: g!.id, ...goalDataFor(r, idea.method, value, minutes) });
  }
  if (raised) {
    // Halfway through its visits, or today when it has too few to split.
    const mid = n > 1 ? past[Math.floor(n / 2)]!.on : null;
    await tx.insert(goalChanges).values({ goalId: g!.id, kind: "target", target: idea.target, byId: c.bcbaId, at: mid ? sql`${mid}::date` : sql`now()` });
  }
  return g!.id;
}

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
    .where(and(eq(clients.status, "active"), isNotNull(clients.bcbaId)))
    // In one order every time, so the same draws land on the same people.
    .orderBy(asc(clients.lastName), asc(clients.firstName), asc(clients.uci));
  let made = 0;
  let anyRaised = false;
  const used = new Set<GoalIdea["method"]>();
  for (const c of people) {
    const service = (["fbs", "consulting"] as const).find((s) => c.services.includes(s));
    if (!service || r.next() < 0.2) continue;
    const past = await visitsOf(tx, c.id, service);
    const drawn = [...GOAL_IDEAS].sort(() => r.next() - 0.5);
    // A method no goal has yet goes first, so dev always shows every method.
    const isNew = (i: GoalIdea) => !used.has(i.method);
    const ideas = [...drawn.filter(isNew), ...drawn.filter((i) => !isNew(i))].slice(0, r.int(1, 3));
    for (const idea of ideas) {
      used.add(idea.method);
      // The first such goal always has its target raised, so dev always shows a change on a chart.
      const raisable = idea.direction === "at_least" && idea.method !== "trials";
      const raised = raisable && (!anyRaised || r.next() < 0.35);
      if (raised) anyRaised = true;
      await addGoal(tx, r, c, service, past, idea, raised);
      made += 1;
    }
  }
  return made;
}

/**
 * GOAL-06 (D-87), local development only: the portal's family login sees goals.
 * Each of their active clients with a BCBA and no goals yet gets three, for the
 * service most of their visits are for: one with a raised target, one marked met
 * on its last visit, and one the BCBA keeps from the family, which the portal
 * never shows. Returns how many goals were made; 0 once they have goals.
 */
export async function seedFamilyGoals(tx: Tx, slug: string, email: string): Promise<number> {
  const r = random(`${slug}:family-goals`);
  const mine = await tx
    .selectDistinct({ id: clients.id, bcbaId: clients.bcbaId })
    .from(clientContacts)
    .innerJoin(clients, eq(clients.id, clientContacts.clientId))
    .where(and(eq(clientContacts.email, email), isNull(clientContacts.archivedAt), ne(clientContacts.relationship, "facility"), eq(clients.status, "active"), isNotNull(clients.bcbaId)));
  let made = 0;
  for (const c of mine) {
    const [had] = await tx.select({ id: goals.id }).from(goals).where(eq(goals.clientId, c.id)).limit(1);
    if (had) continue;
    const [most] = await tx.execute<{ kind: ClientService }>(sql`
      select s.kind from app.visits v join app.authorizations a on a.id = v.authorization_id join app.vendor_services s on s.id = a.vendor_service_id
      where v.client_id = ${c.id} and s.kind is not null and v.check_in_at is not null and v.status not in ('cancelled', 'missed')
      group by s.kind order by count(*) desc, s.kind limit 1`);
    if (!most) continue;
    const past = await visitsOf(tx, c.id, most.kind);
    const [rising, met, kept] = [GOAL_IDEAS[0], GOAL_IDEAS[3], GOAL_IDEAS[1]];
    await addGoal(tx, r, c, most.kind, past, rising, true);
    const metId = await addGoal(tx, r, c, most.kind, past, met, false);
    const last = past.at(-1)?.on ?? null;
    await tx.update(goals).set({ status: "met" }).where(eq(goals.id, metId));
    await tx.insert(goalChanges).values({ goalId: metId, kind: "met", byId: c.bcbaId, at: last ? sql`${last}::date` : sql`now()` });
    const keptId = await addGoal(tx, r, c, most.kind, past, kept, false);
    await tx.update(goals).set({ shownToFamily: false }).where(eq(goals.id, keptId));
    made += 3;
  }
  return made;
}

const SUPERVISION_NOTES = [
  "Watched a session at home. Prompting faded well; practised pairing before demands.",
  "Reviewed data sheets and graphing. Talked through when to fade reinforcement.",
  "Role-played the crisis plan steps and the call to the on-call BCBA.",
  "Observed a community outing. Feedback on giving choices before transitions.",
] as const;

/**
 * SUP-01 (D-71): supervision for each consultant with a supervisor, this month and
 * the two before: most months two individual meetings, some one; and a group
 * meeting a month for each BCBA's team. About half name a client observed, one of
 * the BCBA's own clients, with a note. Synthetic only.
 */
export async function seedSupervision(tx: Tx, slug: string): Promise<number> {
  const [had] = await tx.select({ id: supervisions.id }).from(supervisions).limit(1);
  if (had) return 0;
  const r = random(`${slug}:supervision`);
  const team = await tx
    .select({ id: staff.id, supervisorId: staff.supervisorId, roles: staff.roles })
    .from(staff)
    .where(and(eq(staff.active, true), isNotNull(staff.supervisorId)));
  const people = team.filter((p) => p.roles.includes("consultant"));
  const [today] = await tx.execute<{ d: string }>(sql`select current_date::text as d`);
  const now = today!.d;
  const months = [0, 1, 2].map((back) => {
    const d = new Date(`${now.slice(0, 7)}-01T00:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() - back);
    return d.toISOString().slice(0, 7);
  });
  const dayIn = (month: string) => {
    const last = month === now.slice(0, 7) ? Number(now.slice(8, 10)) : 28;
    return `${month}-${String(r.int(1, Math.max(1, last))).padStart(2, "0")}`;
  };
  const clientOf = new Map<string, string[]>();
  for (const c of await tx.select({ id: clients.id, bcbaId: clients.bcbaId }).from(clients).where(and(eq(clients.status, "active"), isNotNull(clients.bcbaId)))) {
    clientOf.set(c.bcbaId!, [...(clientOf.get(c.bcbaId!) ?? []), c.id]);
  }
  let made = 0;
  const log = async (supervisorId: string, staffIds: string[], day: string, minutes: number, kind: "individual" | "group", mode: "in_person" | "remote") => {
    const [v] = await tx.insert(supervisions).values({ supervisorId, day, minutes, kind, mode, createdBy: supervisorId, updatedBy: supervisorId }).returning({ id: supervisions.id });
    await tx.insert(supervisionPeople).values(staffIds.map((staffId) => ({ supervisionId: v!.id, staffId })));
    const theirs = clientOf.get(supervisorId) ?? [];
    if (theirs.length && r.next() < 0.5) {
      await tx.insert(supervisionNotes).values({ supervisionId: v!.id, clientId: r.pick(theirs), notes: r.pick(SUPERVISION_NOTES) });
    }
    made += 1;
  };
  for (const month of months) {
    for (const p of people) {
      // Most people get two meetings a month; some only one, so dev shows someone short.
      const meetings = r.next() < 0.75 ? 2 : 1;
      for (let i = 0; i < meetings; i++) await log(p.supervisorId!, [p.id], dayIn(month), r.pick([30, 45, 60, 90]), "individual", r.next() < 0.7 ? "in_person" : "remote");
    }
    const bySupervisor = new Map<string, string[]>();
    for (const p of people) bySupervisor.set(p.supervisorId!, [...(bySupervisor.get(p.supervisorId!) ?? []), p.id]);
    for (const [supervisorId, ids] of bySupervisor) {
      if (ids.length >= 2) await log(supervisorId, ids.slice(0, 6), dayIn(month), 60, "group", "remote");
    }
  }
  return made;
}

