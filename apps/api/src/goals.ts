// GOAL-01 to GOAL-05 (D-72): a client's goals, the data the consultant takes
// for them during a visit, each visit's value, and the export. Raw numbers are
// stored; values are worked out on read by @tendline/domain (GOAL-03), the same
// for the chart, the CSV and the PDF. Goals and their data are client data:
// row-level security narrows them to the reader's clients (0031) and closes them
// to the portal. Audit rows carry no goal names or numbers.
import { Hono, type Context } from "hono";
import { and, asc, eq, inArray, sql, type SQL } from "drizzle-orm";
import { agencySettings, auditEvents, clients, goalChanges, goals, visitGoalData, visits, withTenant, type Db, type Tx } from "@tendline/db";
import {
  CLIENT_SERVICES,
  GOAL_DIRECTIONS,
  GOAL_MAX_COUNT,
  GOAL_MAX_SECONDS,
  GOAL_MEASURE_MAX,
  GOAL_METHODS,
  GOAL_MET_AFTER_MAX,
  GOAL_NAME_MAX,
  GOAL_PERIODS,
  GOAL_STATUSES,
  GOAL_TARGET_MAX,
  type ClientGoals,
  type ClientService,
  type Goal,
  type GoalChange,
  type GoalData,
  type GoalDetail,
  type GoalExport,
  type GoalFamilyInput,
  type GoalInput,
  type GoalPeriod,
  type GoalPoint,
  type GoalStatus,
  type MyClientGoal,
  type MyClientGoals,
  MY_CLIENT_GOAL_MONTHS,
  PORTAL_GOAL_MONTHS,
  PORTAL_GOAL_STATUSES,
  type PortalGoal,
  type PortalGoals,
  type VisitGoal,
  type VisitGoals,
} from "@tendline/contracts";
import { goalValue, targetReached } from "@tendline/domain";
import { csv, goalsPdf, type AgencyArt } from "@tendline/documents";
import { goalsPdfWords, staffFormat, terms, type Lang } from "@tendline/i18n";
import { audit } from "./audit.ts";
import { type Env, fail, UUID, zoneOf } from "./http.ts";
import { asBody, Invalid, isoDate, oneOf, requiredText } from "./parse.ts";
import { recordLocked } from "./individual-notes.ts";
import { submittedNotes } from "./team-notes.ts";
import { addDays, dayOf, minutesApart, viewerToday } from "./time.ts";

const NOT_FOUND = "No goal with that ID";

/** The reader's today. */
const todayOf = async (tx: Tx) => (await tx.execute<{ today: string }>(sql`select app.viewer_today()::text as today`))[0]!.today;
const NO_CLIENT = "No individual with that ID";

const goalOut = (g: typeof goals.$inferSelect, addedOn: string, changedOn: string): Goal => ({
  id: g.id,
  name: g.name,
  measure: g.measure,
  method: g.method,
  service: g.service,
  target: g.target,
  direction: g.direction,
  metAfter: g.metAfter,
  status: g.status,
  shownToFamily: g.shownToFamily,
  addedOn,
  changedOn,
});

/** The goals, as the API sends them, with the agency days they were added and last changed. */
async function loadGoals(tx: Tx, where: SQL | undefined): Promise<Goal[]> {
  const rows = await tx
    .select({ g: goals, addedOn: sql<string>`to_char(${goals.createdAt}, 'YYYY-MM-DD')`, changedOn: sql<string>`to_char(${goals.updatedAt}, 'YYYY-MM-DD')` })
    .from(goals)
    .where(where)
    .orderBy(asc(goals.status), asc(goals.createdAt));
  return rows.map((r) => goalOut(r.g, r.addedOn, r.changedOn));
}

/** GOAL-03: each visit's value for these goals, in visit order, from `from` on (an agency day) and up to `to`. */
async function pointsOf(tx: Tx, list: readonly Goal[], from: string | null, to: string | null = null): Promise<Map<string, GoalPoint[]>> {
  const out = new Map<string, GoalPoint[]>(list.map((g) => [g.id, []]));
  if (!list.length) return out;
  const when = sql`coalesce(${visits.checkInAt}, ${visits.scheduledStart})`;
  const rows = await tx
    .select({
      goalId: visitGoalData.goalId,
      visitId: visitGoalData.visitId,
      day: dayOf(when),
      minutes: minutesApart(visits.checkInAt, visits.checkOutAt),
      count: visitGoalData.count,
      seconds: visitGoalData.seconds,
      correct: visitGoalData.correct,
      incorrect: visitGoalData.incorrect,
    })
    .from(visitGoalData)
    .innerJoin(visits, eq(visits.id, visitGoalData.visitId))
    .where(
      and(
        inArray(
          visitGoalData.goalId,
          list.map((g) => g.id),
        ),
        sql`${visits.status} not in ('cancelled', 'missed')`,
        from ? sql`${dayOf(when)} >= ${from}` : sql`true`,
        to ? sql`${dayOf(when)} <= ${to}` : sql`true`,
      ),
    )
    .orderBy(asc(when));
  const byId = new Map(list.map((g) => [g.id, g]));
  for (const r of rows) {
    const v = goalValue(byId.get(r.goalId)!.method, r, r.minutes);
    if (v) out.get(r.goalId)!.push({ visitId: r.visitId, day: r.day!, value: v.value, of: v.of });
  }
  return out;
}

async function changesOf(tx: Tx, goalIds: readonly string[], from: string | null = null, to: string | null = null): Promise<Map<string, GoalChange[]>> {
  const out = new Map<string, GoalChange[]>(goalIds.map((id) => [id, []]));
  if (!goalIds.length) return out;
  const rows = await tx.execute<{ goal_id: string; on: string; kind: GoalChange["kind"]; target: string | null; by: string | null }>(sql`
    select c.goal_id, to_char(c.at, 'YYYY-MM-DD') as on, c.kind, c.target::text as target, s.name as by
    from app.goal_changes c left join app.staff s on s.id = c.by_id
    where c.goal_id in ${sql`(${sql.join(goalIds.map((id) => sql`${id}`), sql`, `)})`}
      and (${from}::date is null or c.at::date >= ${from}::date) and (${to}::date is null or c.at::date <= ${to}::date)
    order by c.at`);
  for (const r of rows) out.get(r.goal_id)!.push({ on: r.on, kind: r.kind, target: r.target === null ? null : Number(r.target), by: r.by });
  return out;
}

const reachedOf = (g: Goal, points: readonly GoalPoint[]) =>
  targetReached(
    points.map((p) => p.value),
    g.target,
    g.direction,
    g.metAfter,
  );

async function clientGoals(tx: Tx, clientId: string): Promise<ClientGoals> {
  const list = await loadGoals(tx, eq(goals.clientId, clientId));
  const points = await pointsOf(tx, list, null);
  return {
    items: list.map((g) => {
      const mine = points.get(g.id)!;
      return { ...g, last: mine.at(-1) ?? null, points: mine.length, reached: reachedOf(g, mine) };
    }),
  };
}

/**
 * GOAL-06 (D-87): what a family reads in the portal, for the clients they are
 * family for: each active or met goal shown to the family, its values over the
 * last PORTAL_GOAL_MONTHS months and the changes in that time. Row-level
 * security (0165) narrows a portal session the same way; this asks for no more.
 * No staff name, visit, service or note leaves here.
 */
export async function familyGoalsOf(tx: Tx, clientIds: readonly string[]): Promise<PortalGoals> {
  const { today, items } = await chartedGoals(tx, clientIds, PORTAL_GOAL_MONTHS, eq(goals.shownToFamily, true));
  return { today, items: items.map(({ goal, clientId, status, from, metOn, changes, points }): PortalGoal => ({ ...goal, status, from, metOn, changes, clientId, points: points.map((p) => ({ day: p.day, value: p.value, of: p.of })) })) };
}

/** VISIT-23: the same for a consultant's own individual, whether or not the family sees the goal. */
export async function fieldGoalsOf(tx: Tx, clientId: string): Promise<MyClientGoals> {
  const { today, items } = await chartedGoals(tx, [clientId], MY_CLIENT_GOAL_MONTHS);
  const notes = await submittedNotes(tx, [...new Set(items.flatMap((g) => g.points.map((p) => p.visitId)))]);
  return {
    today,
    items: items.map(({ goal, status, from, metOn, changes, points, reached }): MyClientGoal => ({ ...goal, status, from, metOn, changes, reached, points: points.map((p) => ({ ...p, noteId: notes.get(p.visitId)?.noteId ?? null })) })),
  };
}

/** GOAL-04, VISIT-01: the goals these individuals work on now, the one with the newest value first, each with its last visits. One value is no line yet. */
export async function goalsForToday(tx: Tx, clientIds: readonly string[], visitsShown: number) {
  const { items } = await chartedGoals(tx, clientIds, MY_CLIENT_GOAL_MONTHS, eq(goals.status, "active"));
  return items
    .filter((g) => g.points.length > 1)
    .sort((a, b) => b.points.at(-1)!.day.localeCompare(a.points.at(-1)!.day))
    .map(({ goal, clientId, points }) => ({ ...goal, clientId, values: points.slice(-visitsShown).map((p) => p.value) }));
}

/** Active and met goals with their values and changes over the last months, active ones first. */
async function chartedGoals(tx: Tx, clientIds: readonly string[], months: number, only?: SQL) {
  const [row] = await tx.execute<{ today: string; since: string }>(
    sql`select app.viewer_today()::text as today, (app.viewer_today() - make_interval(months => ${months}))::date::text as since`,
  );
  const { today, since } = row!;
  if (!clientIds.length) return { today, items: [] };
  const rows = await tx
    .select({ g: goals, addedOn: sql<string>`to_char(${goals.createdAt}, 'YYYY-MM-DD')` })
    .from(goals)
    .where(and(inArray(goals.clientId, [...clientIds]), only, inArray(goals.status, [...PORTAL_GOAL_STATUSES])))
    .orderBy(asc(goals.status), asc(goals.createdAt));
  const list = rows.map((r) => goalOut(r.g, r.addedOn, r.addedOn));
  const [points, changes] = await Promise.all([pointsOf(tx, list, since), changesOf(tx, list.map((g) => g.id))]);
  return {
    today,
    items: rows.map(({ g }, i) => {
      const mine = points.get(g.id)!;
      // The chart starts when the goal was added, or at its first value when that came first, and never before `since`.
      const start = mine[0] && mine[0].day < list[i]!.addedOn ? mine[0].day : list[i]!.addedOn;
      const from = start > since ? start : since;
      const all = changes.get(g.id)!;
      return {
        goal: { id: g.id, name: g.name, measure: g.measure, method: g.method, target: g.target, direction: g.direction },
        clientId: g.clientId,
        reached: reachedOf(list[i]!, mine),
        status: g.status === "met" ? ("met" as const) : ("active" as const),
        from,
        metOn: g.status === "met" ? (all.findLast((c) => c.kind === "met")?.on ?? null) : null,
        points: mine,
        changes: all.filter((c) => c.on >= from).map((c) => ({ on: c.on, kind: c.kind })),
      };
    }),
  };
}

/** GOAL-01: a goal as typed. A target is a number with at most one decimal; a percent is at most 100. */
function parseGoal(raw: unknown): GoalInput {
  const b = asBody(raw);
  const name = requiredText(b.name, "Name", 1, GOAL_NAME_MAX);
  const measure = requiredText(b.measure, "What is measured", 1, GOAL_MEASURE_MAX);
  const method = oneOf(b.method, GOAL_METHODS, "Method");
  const service = oneOf(b.service, CLIENT_SERVICES, "Service") as ClientService;
  const direction = oneOf(b.direction, GOAL_DIRECTIONS, "Direction");
  const target = b.target;
  if (typeof target !== "number" || !Number.isFinite(target) || target < 0 || target > GOAL_TARGET_MAX || Math.round(target * 10) !== target * 10) {
    throw new Invalid(`The target must be a number from 0 to ${GOAL_TARGET_MAX}, with at most one decimal`);
  }
  if (method === "trials" && target > 100) throw new Invalid("A percent target is at most 100");
  const metAfter = b.metAfter;
  if (typeof metAfter !== "number" || !Number.isInteger(metAfter) || metAfter < 1 || metAfter > GOAL_MET_AFTER_MAX) {
    throw new Invalid(`Met after must be 1 to ${GOAL_MET_AFTER_MAX} visits`);
  }
  return { name, measure, method, service, target, direction, metAfter };
}

const whole = (v: unknown, max: number, what: string) => {
  if (typeof v !== "number" || !Number.isInteger(v) || v < 0 || v > max) throw new Invalid(`${what} must be a whole number from 0 to ${max}`);
  return v;
};

function parseGoalData(raw: unknown): GoalData[] {
  const items = (raw as { items?: unknown } | null)?.items;
  if (!Array.isArray(items) || items.length > 50) throw new Invalid("Send the goal data as a list of 50 or fewer");
  const seen = new Set<string>();
  return items.map((x) => {
    const it = (x ?? {}) as Record<string, unknown>;
    const goalId = typeof it.goalId === "string" && UUID.test(it.goalId) ? it.goalId : null;
    if (!goalId) throw new Invalid("Each item needs its goal");
    if (seen.has(goalId)) throw new Invalid("A goal is in the list twice");
    seen.add(goalId);
    return {
      goalId,
      count: whole(it.count ?? 0, GOAL_MAX_COUNT, "A count"),
      seconds: whole(it.seconds ?? 0, GOAL_MAX_SECONDS, "A time"),
      correct: whole(it.correct ?? 0, GOAL_MAX_COUNT, "Correct trials"),
      incorrect: whole(it.incorrect ?? 0, GOAL_MAX_COUNT, "Incorrect trials"),
    };
  });
}

/**
 * GOAL-02: the goals a visit takes data for: the client's active goals for the
 * visit's service, then any goal already taken in this visit (one paused since).
 */
export async function visitGoalsFor(tx: Tx, visitId: string, clientId: string, service: ClientService | null): Promise<VisitGoal[]> {
  const [list, saved] = await Promise.all([
    service
      ? tx
          .select()
          .from(goals)
          .where(and(eq(goals.clientId, clientId), eq(goals.service, service), eq(goals.status, "active")))
          .orderBy(asc(goals.createdAt))
      : Promise.resolve([]),
    tx.select().from(visitGoalData).where(eq(visitGoalData.visitId, visitId)),
  ]);
  const extra = saved.filter((s) => !list.some((g) => g.id === s.goalId)).map((s) => s.goalId);
  const others = extra.length ? await tx.select().from(goals).where(inArray(goals.id, extra)).orderBy(asc(goals.createdAt)) : [];
  const byGoal = new Map(saved.map((s) => [s.goalId, s]));
  return [...list, ...others].map((g) => {
    const s = byGoal.get(g.id);
    return {
      goal: { id: g.id, name: g.name, measure: g.measure, method: g.method, target: g.target, direction: g.direction },
      data: { goalId: g.id, count: s?.count ?? 0, seconds: s?.seconds ?? 0, correct: s?.correct ?? 0, incorrect: s?.incorrect ?? 0 },
      taken: s !== undefined,
    };
  });
}

/** The service a visit is for, from its authorization. */
async function serviceOf(tx: Tx, visitId: string): Promise<ClientService | null> {
  const [row] = await tx.execute<{ kind: ClientService | null }>(sql`
    select s.kind from app.visits v join app.authorizations a on a.id = v.authorization_id join app.vendor_services s on s.id = a.vendor_service_id
    where v.id = ${visitId}`);
  return row?.kind ?? null;
}

/** Ids from "?goals=a,b", only well-formed ones, at most 20. */
const idList = (raw: string | undefined) => [...new Set((raw ?? "").split(",").filter((x) => UUID.test(x)))].slice(0, 20);

/** The unit a goal's values print with. */
export const goalUnit = (method: Goal["method"], lang: Lang) => terms(lang).goalUnit[method];

export interface GoalOptions {
  /** WEB-08: the agency's logo, icon and wordmark for the PDF. */
  art: (c: Context, tx: Tx) => Promise<AgencyArt>;
  /** The agency's name, when its settings hold no legal name. */
  agencyName: (c: Context<Env>) => Promise<string>;
}

export function goalRoutes(db: Db, opts: GoalOptions) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);
  const clientSeen = async (tx: Tx, id: string) => (await tx.select({ id: clients.id, status: clients.status }).from(clients).where(eq(clients.id, id)))[0] ?? null;

  r.get("/clients/:id/goals", async (c) => {
    const clientId = c.req.param("id");
    if (!UUID.test(clientId)) return fail(c, 404, "NOT_FOUND", NO_CLIENT);
    const body = await inTenant(c, async (tx) => {
      if (!(await clientSeen(tx, clientId))) return null;
      await tx.insert(auditEvents).values(audit(c, "view", "goal", null, clientId));
      return clientGoals(tx, clientId);
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NO_CLIENT);
  });

  // GOAL-01: a new goal. Its first change row holds its target, so the chart starts with it.
  r.post("/clients/:id/goals", async (c) => {
    const clientId = c.req.param("id");
    if (!UUID.test(clientId)) return fail(c, 404, "NOT_FOUND", NO_CLIENT);
    const input = parseGoal(await c.req.json().catch(() => null));
    const body = await inTenant(c, async (tx) => {
      const client = await clientSeen(tx, clientId);
      if (!client) return null;
      if (client.status === "discharged") throw new Invalid("This individual is discharged. Reopen the record to add goals");
      const [made] = await tx
        .insert(goals)
        .values({ clientId, ...input, createdBy: c.var.userId, updatedBy: c.var.userId })
        .returning({ id: goals.id });
      await tx.insert(goalChanges).values({ goalId: made!.id, kind: "added", target: input.target, byId: c.var.userId });
      await tx.insert(auditEvents).values(audit(c, "create", "goal", made!.id, clientId, { method: input.method }));
      return clientGoals(tx, clientId);
    });
    return body ? c.json(body, 201) : fail(c, 404, "NOT_FOUND", NO_CLIENT);
  });

  // GOAL-04 ?months=3|6|12|0: the goal, its values over the period and every change in it.
  r.get("/goals/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const asked = Number(c.req.query("months") ?? "6");
    const months: GoalPeriod = (GOAL_PERIODS as readonly number[]).includes(asked) ? (asked as GoalPeriod) : 6;
    const body = await inTenant(c, async (tx): Promise<GoalDetail | null> => {
      const [goal] = await loadGoals(tx, eq(goals.id, id));
      if (!goal) return null;
      const [row] = await tx
        .select({ clientId: goals.clientId, firstName: clients.firstName, lastName: clients.lastName, today: viewerToday })
        .from(goals)
        .innerJoin(clients, eq(clients.id, goals.clientId))
        .where(eq(goals.id, id));
      const [fromRow] = months ? await tx.execute<{ d: string }>(sql`select (app.viewer_today() - make_interval(months => ${months}))::date::text as d`) : [];
      const from = fromRow?.d ?? null;
      const all = (await pointsOf(tx, [goal], null)).get(id)!;
      await tx.insert(auditEvents).values(audit(c, "view", "goal", id, row!.clientId, { months }));
      return {
        goal,
        client: { id: row!.clientId, firstName: row!.firstName, lastName: row!.lastName },
        months,
        from,
        today: row!.today,
        points: from ? all.filter((p) => p.day >= from) : all,
        changes: (await changesOf(tx, [id])).get(id)!,
        reached: reachedOf(goal, all),
        hasData: all.length > 0,
      };
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // GOAL-01: change a goal. A new target is its own change, so the chart marks it.
  r.patch("/goals/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const input = parseGoal(await c.req.json().catch(() => null));
    const body = await inTenant(c, async (tx) => {
      const [g] = await tx.select().from(goals).where(eq(goals.id, id));
      if (!g) return null;
      if (g.method !== input.method) {
        const [taken] = await tx.select({ id: visitGoalData.id }).from(visitGoalData).where(eq(visitGoalData.goalId, id)).limit(1);
        if (taken) throw new Invalid("This goal has data, so its method stays. Add a new goal for another method");
      }
      await tx.update(goals).set({ ...input, updatedAt: sql`now()`, updatedBy: c.var.userId }).where(eq(goals.id, id));
      if (g.target !== input.target) await tx.insert(goalChanges).values({ goalId: id, kind: "target", target: input.target, byId: c.var.userId });
      const other = g.name !== input.name || g.measure !== input.measure || g.method !== input.method || g.service !== input.service || g.direction !== input.direction || g.metAfter !== input.metAfter;
      if (other) await tx.insert(goalChanges).values({ goalId: id, kind: "edited", byId: c.var.userId });
      await tx.insert(auditEvents).values(audit(c, "update", "goal", id, g.clientId, { target: g.target !== input.target, edited: other }));
      return clientGoals(tx, g.clientId);
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // GOAL-01: pause, resume or mark met. History is kept either way.
  r.post("/goals/:id/status", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const status = oneOf(asBody(await c.req.json().catch(() => null)).status, GOAL_STATUSES, "Status") as GoalStatus;
    const body = await inTenant(c, async (tx) => {
      const [g] = await tx.select().from(goals).where(eq(goals.id, id));
      if (!g) return null;
      if (g.status === status) return clientGoals(tx, g.clientId);
      await tx.update(goals).set({ status, updatedAt: sql`now()`, updatedBy: c.var.userId }).where(eq(goals.id, id));
      await tx.insert(goalChanges).values({ goalId: id, kind: status === "active" ? "resumed" : status, byId: c.var.userId });
      await tx.insert(auditEvents).values(audit(c, "update", "goal", id, g.clientId, { status }));
      return clientGoals(tx, g.clientId);
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // GOAL-06 (D-87): whether the family sees this goal in the portal. The switch on the Goals tab saves it at once.
  // It is not a change to the goal, so the chart marks nothing.
  r.post("/goals/:id/family", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const { shown } = asBody(await c.req.json().catch(() => null));
    if (typeof shown !== "boolean") throw new Invalid("Say whether the family sees this goal: true or false");
    const input: GoalFamilyInput = { shown };
    const body = await inTenant(c, async (tx) => {
      const [g] = await tx.select({ clientId: goals.clientId, shownToFamily: goals.shownToFamily }).from(goals).where(eq(goals.id, id));
      if (!g) return null;
      if (g.shownToFamily !== input.shown) {
        await tx.update(goals).set({ shownToFamily: input.shown }).where(eq(goals.id, id));
        await tx.insert(auditEvents).values(audit(c, "update", "goal", id, g.clientId, { shownToFamily: input.shown }));
      }
      return clientGoals(tx, g.clientId);
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  /** GOAL-05: the chosen goals' values for the period, audited as an export. */
  const exportOf = async (c: Context<Env>, tx: Tx, clientId: string, format: "csv" | "pdf"): Promise<GoalExport | null> => {
    const [client] = await tx.select({ id: clients.id, firstName: clients.firstName, lastName: clients.lastName, uci: clients.uci }).from(clients).where(eq(clients.id, clientId));
    if (!client) return null;
    const today = await todayOf(tx);
    const to = c.req.query("to") ? isoDate(c.req.query("to"), "The last day") : today;
    const from = c.req.query("from") ? isoDate(c.req.query("from"), "The first day") : addDays(to, -182);
    if (from > to) throw new Invalid("The first day must be on or before the last day");
    const chosen = idList(c.req.query("goals"));
    const list = (await loadGoals(tx, eq(goals.clientId, clientId))).filter((g) => !chosen.length || chosen.includes(g.id));
    if (!list.length) throw new Invalid("Choose at least one goal");
    const [points, changes] = await Promise.all([pointsOf(tx, list, from, to), changesOf(tx, list.map((g) => g.id), from, to)]);
    await tx.insert(auditEvents).values(audit(c, "export", "goal", null, clientId, { format, goals: list.length, from, to }));
    return { client, from, to, goals: list.map((g) => ({ goal: g, points: points.get(g.id)!, changes: changes.get(g.id)! })) };
  };

  // GOAL-05: the chosen goals' values as a spreadsheet, one row a visit, in the reader's language.
  // The file name holds the period, never the client.
  r.get("/clients/:id/goals/csv", async (c) => {
    const clientId = c.req.param("id");
    if (!UUID.test(clientId)) return fail(c, 404, "NOT_FOUND", NO_CLIENT);
    const lang: Lang = c.req.query("lang") === "es" ? "es" : "en";
    const data = await inTenant(c, (tx) => exportOf(c, tx, clientId, "csv"));
    if (!data) return fail(c, 404, "NOT_FOUND", NO_CLIENT);
    const w = goalsPdfWords(lang).csv;
    const words = terms(lang);
    const rows = data.goals.flatMap(({ goal, points }) =>
      points.map((p) => [goal.name, words.goalMethod[goal.method], words.service[goal.service], goal.target, words.goalDirection[goal.direction], words.goalStatus[goal.status], p.day, p.value, p.of]),
    );
    return new Response(csv([w.goal, w.method, w.service, w.target, w.direction, w.status, w.day, w.value, w.of], rows), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="goals-${data.from}-to-${data.to}.csv"`,
        "Cache-Control": "private, no-store",
      },
    });
  });

  // GOAL-05: the chosen goals as a PDF of their charts, in the reader's language (?lang=es).
  // The file name holds the period, never the client.
  r.get("/clients/:id/goals/pdf", async (c) => {
    const clientId = c.req.param("id");
    if (!UUID.test(clientId)) return fail(c, 404, "NOT_FOUND", NO_CLIENT);
    const lang: Lang = c.req.query("lang") === "es" ? "es" : "en";
    const made = await inTenant(c, async (tx) => {
      const data = await exportOf(c, tx, clientId, "pdf");
      if (!data) return null;
      const [s] = await tx.select({ legalName: agencySettings.legalName }).from(agencySettings);
      const today = await todayOf(tx);
      const w = goalsPdfWords(lang);
      const words = terms(lang);
      const f = staffFormat(lang);
      const changeLine = (ch: GoalChange, unit: string) =>
        `${words.goalChange[ch.kind]}${ch.target !== null ? `: ${ch.target}${unit}` : ""}${ch.by ? ` · ${ch.by}` : ""}`;
      const bytes = await goalsPdf({
        agency: s?.legalName ?? (await opts.agencyName(c)),
        art: await opts.art(c, tx),
        client: `${data.client.firstName} ${data.client.lastName}`,
        uci: data.client.uci,
        period: words.goalPeriodRange(f.date(data.from), f.date(data.to)),
        from: data.from,
        to: data.to,
        goals: data.goals.map(({ goal, points, changes }) => {
          const unit = words.goalUnit[goal.method];
          return {
            name: goal.name,
            facts: [
              [w.measure, goal.measure],
              [w.method, words.goalMethod[goal.method]],
              [w.service, words.service[goal.service]],
              [w.target, `${w.targetLine(`${goal.target}${unit}`, goal.direction)}. ${w.metAfter(goal.metAfter)}`],
              [w.status, words.goalStatus[goal.status]],
            ],
            target: goal.target,
            unit,
            points: points.map((p) => ({ at: p.day, day: f.dateShort(p.day), value: p.value })),
            changes: changes.map((ch) => ({ at: ch.on, day: f.dateShort(ch.on), what: changeLine(ch, unit) })),
          };
        }),
        printedOn: f.date(today),
        words: w,
      });
      return { bytes, from: data.from, to: data.to };
    });
    if (!made) return fail(c, 404, "NOT_FOUND", NO_CLIENT);
    return c.body(made.bytes as Uint8Array<ArrayBuffer>, 200, {
      "content-type": "application/pdf",
      "content-disposition": `attachment; filename="goals-${made.from}-to-${made.to}.pdf"`,
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    });
  });

  // GOAL-02: the data for every goal taken in the visit, as it stands. Same rules as behavior data (VISIT-08).
  r.put("/visits/:id/goals", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", "Not found");
    const items = parseGoalData(await c.req.json().catch(() => null));
    const body = await inTenant(c, async (tx): Promise<VisitGoals | null> => {
      const [v] = await tx.select({ status: visits.status, staffId: visits.staffId, clientId: visits.clientId }).from(visits).where(eq(visits.id, id));
      if (!v) return null;
      if (c.var.userId && c.var.userId !== v.staffId) throw new Invalid("Only the consultant on this visit can take its goal data");
      if (v.status === "scheduled") throw new Invalid("Check in before you take goal data");
      if (await recordLocked(tx, id, v.status)) throw new Invalid("The visit and its note are submitted, so the goal data is locked");
      const service = await serviceOf(tx, id);
      const allowed = new Set((await visitGoalsFor(tx, id, v.clientId, service)).map((g) => g.goal.id));
      if (items.some((i) => !allowed.has(i.goalId))) throw new Invalid("A goal in the list is not an active goal of this visit's service");
      await tx.delete(visitGoalData).where(eq(visitGoalData.visitId, id));
      if (items.length) await tx.insert(visitGoalData).values(items.map((i) => ({ visitId: id, ...i, updatedBy: c.var.userId })));
      await tx.insert(auditEvents).values(audit(c, "update", "visit", id, v.clientId, { goals: items.length }));
      return { items: await visitGoalsFor(tx, id, v.clientId, service) };
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", "Not found");
  });

  return r;
}

export { serviceOf as visitServiceOf };
