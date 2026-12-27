// Tasks (TASK-01 to TASK-04, CRISIS-04): one thing one person has to do by a
// day. Everyone makes tasks and sees the ones assigned to them or made by
// them; Owner and Operations see every task (row-level security, migration
// 0140). A task may name a client: the name shows only to those who see the
// client (CLIENT-01), and the notice to the assignee names no client and
// quotes nothing (PLAT-04).
import { Hono, type Context } from "hono";
import { and, asc, eq, isNull, ne, or, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { auditEvents, clients, crisisCalls, incidentKinds, incidents, notifications, staff, stillWorking, tasks, withTenant, type Db, type Tx } from "@tendline/db";
import {
  TASK_DUE_SOON_DAYS,
  TASK_FILTERS,
  TASK_MAX,
  TASK_QUERY,
  TASK_SORT_START,
  TASK_SORTS,
  listSize,
  listSort,
  pageRows,
  sortRows,
  TASK_REPEATS,
  TASK_UNDO_MINUTES,
  TASK_VIEWS,
  type MyTaskCounts,
  type MyTaskTabs,
  type Task,
  type TaskFilter,
  type TaskInput,
  type TaskList,
  type TaskOptions,
  type TaskState,
  type TaskView,
  nextTaskDue,
} from "@tendline/contracts";
import { fieldWords } from "@tendline/i18n";
import { audit } from "./audit.ts";
import { fail, UUID, zoneOf, type Env } from "./http.ts";
import { kindOut } from "./incidents.ts";
import { asBody, Invalid, isoDate, oneOf, optionalText, requiredText } from "./parse.ts";
import { seesAllNames } from "./notifications.ts";
import { addDays, local, split, viewerToday } from "./time.ts";

const NOT_FOUND = "No task with that ID";

/** TASK-04: Owner and Operations see every task (the same roles as app.sees_all_tasks() in SQL). */
export const seesAllTasks = (roles: readonly string[]) => roles.includes("owner") || roles.includes("operations");

const assignees = alias(staff, "assignee");
const makers = alias(staff, "maker");
const finishers = alias(staff, "finisher");

/** TASK-03: where a task stands on the reader's calendar. */
const stateOf = sql<TaskState>`case
  when ${tasks.doneAt} is not null then 'done'
  when ${tasks.dueOn} < app.viewer_today() then 'overdue'
  when ${tasks.dueOn} <= app.viewer_today() + ${TASK_DUE_SOON_DAYS}::int then 'due_soon'
  else 'open' end`;

const FILTER: Record<TaskFilter, SQL> = {
  not_done: sql`${tasks.doneAt} is null`,
  overdue: sql`${tasks.doneAt} is null and ${tasks.dueOn} < app.viewer_today()`,
  due_soon: sql`${tasks.doneAt} is null and ${tasks.dueOn} >= app.viewer_today() and ${tasks.dueOn} <= app.viewer_today() + ${TASK_DUE_SOON_DAYS}::int`,
  done: sql`${tasks.doneAt} is not null`,
  all: sql`true`,
};

type Reader = { me: string | null; all: boolean; names: boolean };
const readerOf = (c: Context<Env>): Reader => ({ me: c.var.userId ?? null, all: seesAllTasks(c.var.roles), names: seesAllNames(c.var.roles) });

function tasksQuery(tx: Tx, r: Reader) {
  // CLIENT-01: a client in full for Owner, Operations, or the client's own BCBA or team; else initials.
  const named = sql<boolean>`(${r.names}::boolean or ${clients.bcbaId} = ${r.me} or exists (
    select 1 from app.client_team ct where ct.client_id = ${clients.id} and ct.staff_id = ${r.me} and ct.ended_on is null))`;
  return tx
    .select({
      t: tasks,
      state: stateOf,
      created: local(tasks.createdAt),
      done: local(tasks.doneAt),
      client: { id: clients.id, firstName: clients.firstName, lastName: clients.lastName },
      named,
      call: { clientId: crisisCalls.clientId, outcome: crisisCalls.outcome },
      callAt: local(crisisCalls.receivedAt),
      // The incidents table's own policy hides an incident the reader does not see.
      incident: incidents.id,
      incidentKind: incidentKinds,
      incidentAt: local(incidents.occurredAt),
      assignee: { id: assignees.id, name: assignees.name },
      maker: { id: makers.id, name: makers.name },
      finisher: finishers.name,
    })
    .from(tasks)
    .innerJoin(assignees, eq(assignees.id, tasks.assigneeId))
    .leftJoin(makers, eq(makers.id, tasks.createdBy))
    .leftJoin(finishers, eq(finishers.id, tasks.doneBy))
    // The clients table's own policy hides a client the reader does not see.
    .leftJoin(clients, eq(clients.id, tasks.clientId))
    .leftJoin(crisisCalls, eq(crisisCalls.id, tasks.crisisCallId))
    .leftJoin(incidents, eq(incidents.id, tasks.incidentId))
    .leftJoin(incidentKinds, eq(incidentKinds.id, incidents.kindId));
}

type Row = Awaited<ReturnType<typeof tasksQuery>>[number];

function taskOut(r: Row, me: Reader): Task {
  const t = r.t;
  const mine = me.me !== null && (t.assigneeId === me.me || t.createdBy === me.me);
  const open = t.doneAt === null;
  return {
    id: t.id,
    title: t.title,
    notes: t.notes,
    dueOn: t.dueOn,
    state: r.state,
    repeat: t.repeat,
    assignee: r.assignee,
    createdBy: r.maker?.id ? { id: r.maker.id, name: r.maker.name } : null,
    client: r.client?.id ? { id: r.client.id, firstName: r.client.firstName, lastName: r.client.lastName, named: r.named === true } : null,
    clientHidden: t.clientId !== null && !r.client?.id,
    fromCrisisCall: t.crisisCallId !== null,
    crisisCall: t.crisisCallId && r.call?.clientId ? { id: t.crisisCallId, clientId: r.call.clientId, at: split(r.callAt)!, outcome: r.call.outcome } : null,
    fromIncident: t.incidentId !== null,
    incident: t.incidentId && r.incident && r.incidentKind ? { id: t.incidentId, kind: kindOut(r.incidentKind), at: split(r.incidentAt)! } : null,
    done: open ? null : { at: split(r.done)!, by: r.finisher ?? null, note: t.doneNote },
    createdAt: split(r.created)!,
    can: {
      edit: open && (mine || me.all),
      remove: open && t.crisisCallId === null && (t.createdBy === me.me || me.all),
      finish: open && (mine || me.all),
    },
  };
}

/** TASK-02: the next due day of a repeating task, from the day the last one was due. */
export const nextDue = nextTaskDue;

/** POST /tasks and PATCH /tasks/{id}. On a change, only the fields sent. */
export function parseTask(body: unknown, partial: boolean): Partial<TaskInput> {
  const b = asBody(body);
  const out: Partial<TaskInput> = {};
  if (!partial || b.title !== undefined) out.title = requiredText(b.title, "Title", 1, TASK_MAX.title);
  if (b.notes !== undefined) out.notes = optionalText(b.notes, "Notes", TASK_MAX.notes) ?? "";
  if (!partial || b.dueOn !== undefined) out.dueOn = isoDate(b.dueOn, "Due date");
  if (!partial || b.assigneeId !== undefined) {
    if (typeof b.assigneeId !== "string" || !UUID.test(b.assigneeId)) throw new Invalid("Choose who the task is for");
    out.assigneeId = b.assigneeId;
  }
  if (b.clientId !== undefined) {
    if (b.clientId !== null && b.clientId !== "" && (typeof b.clientId !== "string" || !UUID.test(b.clientId))) throw new Invalid("Choose the individual from the list");
    out.clientId = b.clientId || null;
  }
  if (b.repeat !== undefined) out.repeat = oneOf(b.repeat, TASK_REPEATS, "Repeat");
  return out;
}

/** PLAT-04: the assignee hears that a task is theirs. The notice holds the task's ID only. */
export async function tellAssignee(tx: Tx, taskId: string, assigneeId: string, by: string | null) {
  if (assigneeId === by) return;
  await tx
    .insert(notifications)
    .values({ staffId: assigneeId, kind: "task_assigned", entityId: taskId, dedupeKey: `task_assigned:${taskId}:${assigneeId}` })
    .onConflictDoNothing();
}

/**
 * TASK-01, D-98: someone else gave a task a new due day, so its maker hears it, whether or not it was
 * late. The notice holds the task's ID only. The same move twice tells once.
 */
async function tellMaker(tx: Tx, t: { id: string; createdBy: string | null; dueOn: string }, dueOn: string, by: string | null) {
  if (!t.createdBy || t.createdBy === by) return;
  await tx
    .insert(notifications)
    .values({ staffId: t.createdBy, kind: "task_moved", entityId: t.id, dedupeKey: `task_moved:${t.id}:${t.dueOn}:${dueOn}` })
    .onConflictDoNothing();
}

/** CRISIS-04: the follow-up task of a call just logged, due the day after the call. */
export async function crisisFollowUpTask(tx: Tx, call: { id: string; clientId: string; staffId: string; note: string; day: string }, by: string | null) {
  const [row] = await tx
    .insert(tasks)
    .values({ dueOn: addDays(call.day, 1), assigneeId: call.staffId, clientId: call.clientId, crisisCallId: call.id, notes: call.note, createdBy: by })
    .onConflictDoNothing()
    .returning({ id: tasks.id });
  if (row) await tellAssignee(tx, row.id, call.staffId, by);
  return row?.id ?? null;
}

/**
 * TASK-02, CRISIS-04: marks a task done. A repeating task makes the next one
 * (once, however often this runs); a crisis follow-up marks its call's follow-up done.
 */
export async function finishTask(tx: Tx, id: string, by: string | null, note: string): Promise<boolean> {
  const [t] = await tx
    .update(tasks)
    .set({ doneAt: sql`now()`, doneBy: by, doneNote: note })
    .where(and(eq(tasks.id, id), isNull(tasks.doneAt)))
    .returning();
  if (!t) return false;
  const next = nextDue(t.dueOn, t.repeat);
  if (next) {
    const [made] = await tx
      .insert(tasks)
      .values({ title: t.title, notes: t.notes, dueOn: next, assigneeId: t.assigneeId, clientId: t.clientId, repeat: t.repeat, previousId: t.id, createdBy: t.createdBy })
      .onConflictDoNothing()
      .returning({ id: tasks.id });
    // Someone else finished it: the assignee hears that the next one is theirs.
    if (made && by !== t.assigneeId) await tellAssignee(tx, made.id, t.assigneeId, by);
  }
  if (t.crisisCallId) {
    await tx.update(crisisCalls).set({ followUpDoneAt: sql`now()` }).where(and(eq(crisisCalls.id, t.crisisCallId), isNull(crisisCalls.followUpDoneAt)));
  }
  return true;
}

/**
 * TASK-02, CRISIS-04: takes "done" back, for the person who said it and only for
 * TASK_UNDO_MINUTES. The next one of a repeating task goes, unless it is done
 * already; a crisis call's follow-up is open again. False when it is too late.
 */
export async function reopenTask(tx: Tx, id: string, by: string | null): Promise<boolean> {
  const [next] = await tx.select({ doneAt: tasks.doneAt }).from(tasks).where(eq(tasks.previousId, id));
  if (next?.doneAt) return false;
  const [t] = await tx
    .update(tasks)
    .set({ doneAt: null, doneBy: null, doneNote: "" })
    .where(and(eq(tasks.id, id), by ? eq(tasks.doneBy, by) : isNull(tasks.doneBy), sql`${tasks.doneAt} > now() - make_interval(mins => ${TASK_UNDO_MINUTES})`))
    .returning();
  if (!t) return false;
  if (next) await tx.delete(tasks).where(eq(tasks.previousId, id));
  if (t.crisisCallId) await tx.update(crisisCalls).set({ followUpDoneAt: null }).where(eq(crisisCalls.id, t.crisisCallId));
  return true;
}

/** TASK-04: the reader's own open tasks that are overdue or due today. */
export async function myTaskCounts(tx: Tx, me: string): Promise<MyTaskCounts> {
  const [n] = await tx
    .select({
      overdue: sql<number>`(count(*) filter (where ${tasks.dueOn} < app.viewer_today()))::int`,
      dueToday: sql<number>`(count(*) filter (where ${tasks.dueOn} = app.viewer_today()))::int`,
    })
    .from(tasks)
    .where(and(eq(tasks.assigneeId, me), isNull(tasks.doneAt)));
  return { overdue: n!.overdue, dueToday: n!.dueToday };
}

/** A crisis call's follow-up has no title of its own: the words finds it by are the screens'. */
const CALL_NAMES = [fieldWords("en").tasks.crisisFollowUp, fieldWords("es").tasks.crisisFollowUp];

export function taskRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);

  const one = async (tx: Tx, c: Context<Env>, id: string) => {
    const [row] = await tasksQuery(tx, readerOf(c)).where(eq(tasks.id, id));
    return row ? taskOut(row, readerOf(c)) : null;
  };

  /** The person must be active, and the client one the reader sees. */
  async function check(tx: Tx, input: Partial<TaskInput>) {
    if (input.assigneeId) {
      const [who] = await tx.select({ id: staff.id }).from(staff).where(and(eq(staff.id, input.assigneeId), stillWorking));
      if (!who) throw new Invalid("Choose an active staff member");
    }
    if (input.clientId) {
      const [client] = await tx.select({ id: clients.id }).from(clients).where(eq(clients.id, input.clientId));
      if (!client) throw new Invalid("Choose the individual from the list");
    }
  }

  // TASK-04. ?view=mine|made|both|all (made: tasks the reader gave someone else; both: mine and made)  ?state=not_done|overdue|due_soon|done|all  ?assignee=  ?client=  ?sort=  ?size=  ?page=
  const list = async (c: Context<Env>, f: Partial<Record<(typeof TASK_QUERY)[number] | "q", string>>) => {
    const reader = readerOf(c);
    const view = TASK_VIEWS.find((v) => v === f.view) ?? "mine";
    if (view === "all" && !reader.all) return fail(c, 403, "FORBIDDEN", "Only an Owner or Operations sees every task");
    if (view !== "all" && !reader.me) return c.json({ items: [], counts: { not_done: 0, overdue: 0, due_soon: 0, done: 0, all: 0 }, total: 0, page: 1, pages: 1, today: "" } satisfies TaskList);
    const state = TASK_FILTERS.find((v) => v === f.state) ?? "not_done";
    const { assignee, client } = f;
    const words = (f.q ?? "").toLocaleLowerCase().split(/\s+/).filter(Boolean);
    const body = await inTenant(c, async (tx): Promise<TaskList> => {
      const views: Record<TaskView, () => SQL | undefined> = {
        mine: () => eq(tasks.assigneeId, reader.me!),
        made: () => and(eq(tasks.createdBy, reader.me!), ne(tasks.assigneeId, reader.me!)),
        both: () => or(eq(tasks.assigneeId, reader.me!), eq(tasks.createdBy, reader.me!)),
        all: () => (assignee && UUID.test(assignee) ? eq(tasks.assigneeId, assignee) : undefined),
      };
      const scope = and(
        views[view](),
        client && UUID.test(client) ? eq(tasks.clientId, client) : undefined,
      );
      const [n] = await tx
        .select(Object.fromEntries(TASK_FILTERS.map((x) => [x, sql<number>`(count(*) filter (where ${FILTER[x]}))::int`])) as Record<TaskFilter, SQL<number>>)
        .from(tasks)
        .where(scope);
      const counts = n as Record<TaskFilter, number>;
      const rows = await tasksQuery(tx, reader)
        .where(and(scope, FILTER[state]))
        // Open ones first, soonest due first; then done ones, newest first. The ID keeps pages from repeating a task.
        .orderBy(sql`${tasks.doneAt} desc nulls first`, asc(tasks.dueOn), asc(tasks.createdAt), asc(tasks.id));
      const named = (x: Task) => (x.fromCrisisCall ? CALL_NAMES.join(" ") : x.title);
      const found = rows
        .map((x) => taskOut(x, reader))
        .filter((x) => {
          const text = [named(x), x.assignee.name, x.createdBy?.name, ...(x.client?.named ? [x.client.firstName, x.client.lastName] : [])].join(" ").toLocaleLowerCase();
          return words.every((w) => text.includes(w));
        });
      const sort = listSort(f.sort, TASK_SORTS, TASK_SORT_START);
      const sorted = sort.key === "due" && !sort.down ? found : sortRows(found, sort, { due: (x) => x.dueOn, title: named, person: (x) => x.assignee.name });
      const size = listSize(f.size);
      const { items, page, total } = pageRows(sorted, f.page, size);
      const [today] = await tx.execute<{ today: string }>(sql`select ${viewerToday} as today`);
      // A list that names clients is a read of client data: kept in the log with how many, never the words.
      if (items.some((x) => x.client || x.clientHidden)) {
        await tx.insert(auditEvents).values(audit(c, "view", "task", null, client && UUID.test(client) ? client : null, { list: view, state, count: items.length }));
      }
      return { items, counts, total, page, pages: Math.max(1, Math.ceil(total / size)), today: today!.today };
    });
    return c.json(body);
  };
  r.get("/tasks", (c) => list(c, Object.fromEntries(TASK_QUERY.map((k) => [k, c.req.query(k)]))));
  // The words typed in the search bar go in the body: a name in a URL is PHI.
  r.post("/tasks/search", async (c) => {
    const raw: unknown = await c.req.json().catch(() => null);
    if (typeof raw !== "object" || raw === null) return fail(c, 400, "VALIDATION", "Send a JSON object");
    const b = raw as Record<string, unknown>;
    return list(c, Object.fromEntries([...TASK_QUERY, "q" as const].map((k) => [k, typeof b[k] === "string" ? b[k] : undefined])));
  });

  // TASK-04: the reader's own tasks overdue and due today, and how many their To do and Given by me hold.
  r.get("/tasks/mine/counts", async (c) => {
    const me = c.var.userId;
    if (!me) return c.json({ overdue: 0, dueToday: 0, open: 0, given: 0 } satisfies MyTaskTabs);
    const body = await inTenant(c, async (tx): Promise<MyTaskTabs> => {
      const [n] = await tx
        .select({
          open: sql<number>`(count(*) filter (where ${tasks.assigneeId} = ${me}))::int`,
          given: sql<number>`(count(*) filter (where ${tasks.assigneeId} <> ${me}))::int`,
        })
        .from(tasks)
        .where(and(isNull(tasks.doneAt), or(eq(tasks.assigneeId, me), eq(tasks.createdBy, me))));
      return { ...(await myTaskCounts(tx, me)), open: n!.open, given: n!.given };
    });
    return c.json(body);
  });

  // TASK-01: who a task can go to, and the clients the reader may name on one.
  r.get("/tasks/options", async (c) => {
    const body = await inTenant(c, async (tx): Promise<TaskOptions> => {
      const people = await tx.select({ id: staff.id, name: staff.name }).from(staff).where(stillWorking).orderBy(asc(staff.name));
      const list = await tx
        .select({ id: clients.id, firstName: clients.firstName, lastName: clients.lastName })
        .from(clients)
        .where(ne(clients.status, "discharged"))
        .orderBy(asc(clients.lastName), asc(clients.firstName));
      await tx.insert(auditEvents).values(audit(c, "view", "client", null, null, { list: "task_options", count: list.length }));
      return { people, clients: list };
    });
    return c.json(body);
  });

  r.get("/tasks/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const task = await inTenant(c, async (tx) => {
      const t = await one(tx, c, id);
      if (t?.client) await tx.insert(auditEvents).values(audit(c, "view", "task", id, t.client.id));
      return t;
    });
    return task ? c.json(task) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // TASK-01: anyone makes a task, for themselves or any active person.
  r.post("/tasks", async (c) => {
    const input = parseTask(await c.req.json().catch(() => null), false) as TaskInput;
    const task = await inTenant(c, async (tx) => {
      await check(tx, input);
      const [row] = await tx
        .insert(tasks)
        .values({ title: input.title, notes: input.notes ?? "", dueOn: input.dueOn, assigneeId: input.assigneeId, clientId: input.clientId ?? null, repeat: input.repeat ?? "none", createdBy: c.var.userId })
        .returning({ id: tasks.id });
      await tellAssignee(tx, row!.id, input.assigneeId, c.var.userId);
      await tx.insert(auditEvents).values(audit(c, "create", "task", row!.id, input.clientId ?? null, { repeat: input.repeat ?? "none", own: input.assigneeId === c.var.userId }));
      return (await one(tx, c, row!.id))!;
    });
    return c.json(task, 201);
  });

  // TASK-01: its maker, its assignee, Owner or Operations change an open task. A new assignee is told,
  // and so is the maker when someone else moves the due day.
  r.patch("/tasks/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const input = parseTask(await c.req.json().catch(() => null), true);
    const task = await inTenant(c, async (tx) => {
      const was = await one(tx, c, id);
      if (!was) return null;
      if (!was.can.edit) throw new Invalid(was.done ? "A task that is done stays as it was" : "Only the person who made the task, the person it is for, or the office can change it");
      if (was.fromCrisisCall && (input.clientId !== undefined || input.repeat !== undefined || input.title !== undefined)) {
        throw new Invalid("A crisis call follow-up keeps its individual and does not repeat. Change its due date, notes or person");
      }
      await check(tx, input);
      const [t] = await tx.select().from(tasks).where(eq(tasks.id, id));
      const changed = (Object.keys(input) as (keyof TaskInput)[]).filter((k) => JSON.stringify(input[k] ?? null) !== JSON.stringify((t as Record<string, unknown>)[k] ?? null));
      if (changed.length) {
        // A new due day is a new chance to finish on time: an overdue one tells the supervisor again.
        await tx
          .update(tasks)
          .set({ ...input, ...(input.dueOn && input.dueOn !== t!.dueOn ? { escalatedAt: null } : {}) })
          .where(eq(tasks.id, id));
        if (input.assigneeId && input.assigneeId !== t!.assigneeId) await tellAssignee(tx, id, input.assigneeId, c.var.userId);
        if (input.dueOn && input.dueOn !== t!.dueOn) await tellMaker(tx, t!, input.dueOn, c.var.userId);
        await tx.insert(auditEvents).values(audit(c, "update", "task", id, input.clientId ?? t!.clientId, { fields: changed }));
      }
      return one(tx, c, id);
    });
    return task ? c.json(task) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // TASK-02, TASK-03: done, with an optional note. Done stays done, but for the undo below.
  r.post("/tasks/:id/done", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const b = asBody((await c.req.json().catch(() => ({}))) ?? {});
    const note = optionalText(b.note, "Note", TASK_MAX.doneNote) ?? "";
    const task = await inTenant(c, async (tx) => {
      const was = await one(tx, c, id);
      if (!was) return null;
      if (was.done) return was;
      if (!was.can.finish) throw new Invalid("Only the person the task is for, its maker, or the office can mark it done");
      await finishTask(tx, id, c.var.userId, note);
      await tx.insert(auditEvents).values(audit(c, "update", "task", id, was.client?.id ?? null, { done: true }));
      return one(tx, c, id);
    });
    return task ? c.json(task) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // TASK-02: undo, for the person who marked it done, within TASK_UNDO_MINUTES. An open task stays open.
  r.post("/tasks/:id/reopen", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const task = await inTenant(c, async (tx) => {
      const was = await one(tx, c, id);
      if (!was?.done) return was;
      if (!(await reopenTask(tx, id, c.var.userId))) throw new Invalid("It is too late to undo this. The task stays done");
      await tx.insert(auditEvents).values(audit(c, "update", "task", id, was.client?.id ?? null, { done: false }));
      return one(tx, c, id);
    });
    return task ? c.json(task) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // TASK-01: its maker, Owner or Operations remove an open task. Done tasks and crisis follow-ups stay.
  r.delete("/tasks/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const found = await inTenant(c, async (tx) => {
      const was = await one(tx, c, id);
      if (!was) return false;
      if (!was.can.remove) throw new Invalid(was.fromCrisisCall ? "A crisis call follow-up stays with its call. Mark it done instead" : was.done ? "A task that is done is kept" : "Only the person who made the task, or the office, can remove it");
      // Its notices stay, as all notices do; they read as gone.
      await tx.delete(tasks).where(eq(tasks.id, id));
      await tx.insert(auditEvents).values(audit(c, "update", "task", id, was.client?.id ?? null, { removed: true }));
      return true;
    });
    return found ? c.body(null, 204) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  return r;
}

