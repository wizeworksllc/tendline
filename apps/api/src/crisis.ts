// Crisis line (CRISIS-01 to CRISIS-04): the on-call roster, the call log and the
// plan at hand. Call details are client data: they go to the database and to
// the staff who can open the client, never to a log line or a URL.
import { Hono, type Context } from "hono";
import { and, asc, desc, eq, gt, gte, inArray, isNull, lt, ne, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { auditEvents, cards, clients, clientTeam, crisisCalls, facilities, onCallShifts, phoneCalls, plans, staff, stillWorking, tasks, withTenant, type Db, type Tx } from "@tendline/db";
import {
  CRISIS_CALL_VIEWS,
  CRISIS_CALLS_PAGE,
  CRISIS_CALL_SORT_START,
  CRISIS_CALL_SORTS,
  listSize,
  listSort,
  PLAN_TYPES,
  RECENT_CALL_DAYS,
  type CrisisCall,
  type CrisisCallList,
  type CrisisCallView,
  type CrisisClient,
  type CrisisClientRow,
  type CrisisGoer,
  type OnCallShift,
  type OnCallWeek,
  type PlanSectionTemplate,
} from "@tendline/contracts";
import { audit } from "./audit.ts";
import { type Env, fail, pgCode, UUID, zoneOf } from "./http.ts";
import { Invalid, parseCrisisCall, parseOnCallWeek } from "./parse.ts";
import { seesAllNames } from "./notifications.ts";
import { loadDetail } from "./plans.ts";
import { contactsOf, shareableContacts } from "./client-people.ts";
import { onNow } from "./places.ts";
import { addDays, atTime, dayOf, local, split, stamp, viewerNow, viewerToday } from "./time.ts";
import { crisisFollowUpTask, finishTask } from "./tasks.ts";

const NOT_FOUND = "No call with that ID";
/** A call can be logged up to this many days after it came in, for a call logged the next morning or after a weekend. */
const LATE_LOG_DAYS = 30;

// Every time here is on the reader's clock (D-26): the roster week, its gaps, and a call's time.
const at = atTime;

const takers = alias(staff, "taker");
const followers = alias(staff, "follower");
const taskHolders = alias(staff, "task_holder");

/**
 * CLIENT-01: who may read a client's full name on a call: an Owner or
 * Operations, or the client's own BCBA or team member. Anyone else sees
 * initials, as on Today and Notices.
 */
type Reader = { me: string | null; all: boolean };
const readerOf = (c: Context<Env>): Reader => ({ me: c.var.userId ?? null, all: seesAllNames(c.var.roles) });

function callsQuery(tx: Tx, r: Reader) {
  const named = sql<boolean>`(${r.all}::boolean or ${clients.bcbaId} = ${r.me} or exists (
    select 1 from app.client_team ct where ct.client_id = ${clients.id} and ct.staff_id = ${r.me} and ct.ended_on is null))`;
  return tx
    .select({
      k: crisisCalls,
      received: local(crisisCalls.receivedAt),
      emergency: local(crisisCalls.emergencyCalledAt),
      doneOn: dayOf(crisisCalls.followUpDoneAt),
      client: { id: clients.id, firstName: clients.firstName, lastName: clients.lastName, uci: clients.uci },
      named,
      taker: { id: takers.id, name: takers.name },
      follower: { id: followers.id, name: followers.name },
      // CRISIS-04: a follow-up task is a task (TASK-03), and may have moved to someone else since.
      task: { id: tasks.id, doneOn: dayOf(tasks.doneAt) },
      holder: { id: taskHolders.id, name: taskHolders.name },
    })
    .from(crisisCalls)
    .innerJoin(clients, eq(clients.id, crisisCalls.clientId))
    .innerJoin(takers, eq(takers.id, crisisCalls.takenBy))
    .leftJoin(followers, eq(followers.id, crisisCalls.followUpStaffId))
    .leftJoin(tasks, eq(tasks.crisisCallId, crisisCalls.id))
    .leftJoin(taskHolders, eq(taskHolders.id, tasks.assigneeId));
}

type CallRow = Awaited<ReturnType<typeof callsQuery>>[number];

function callOut(r: CallRow): CrisisCall {
  return {
    id: r.k.id,
    receivedAt: split(r.received)!,
    minutes: r.k.minutes,
    client: { ...r.client, named: r.named === true },
    takenBy: r.taker,
    caller: r.k.caller,
    callerLanguage: r.k.callerLanguage,
    concerns: r.k.concerns,
    stepsUsed: r.k.stepsUsed,
    emergencyCalledAt: split(r.emergency),
    situation: r.k.situation,
    actions: r.k.actions,
    outcome: r.k.outcome,
    followUp: {
      kind: r.k.followUp,
      staff: r.holder?.id ? r.holder : r.follower?.id ? r.follower : null,
      note: r.k.followUpNote,
      doneOn: r.doneOn ?? r.task?.doneOn ?? null,
      taskId: r.task?.id ?? null,
    },
  };
}

const openFollowUp = and(ne(crisisCalls.followUp, "none"), isNull(crisisCalls.followUpDoneAt));

async function nowLocal(tx: Tx): Promise<{ now: string; today: string; monday: string }> {
  const [t] = await tx.execute<{ now: string; today: string; monday: string }>(
    sql`select ${viewerNow} as now, ${viewerToday} as today, date_trunc('week', app.viewer_today())::date::text as monday`,
  );
  return t!;
}

/** When a leaver stops covering: the end of their last day (D-59). */
const leaveEnd = (leavesOn: string | null) => (leavesOn ? `${addDays(leavesOn, 1)}T00:00` : null);

const shiftOut = (s: { id: string; staffId: string; name: string; active: boolean; leavesOn: string | null; start: string | null; end: string | null }, now: string): OnCallShift => ({
  id: s.id,
  staff: { id: s.staffId, name: s.name },
  start: split(s.start)!,
  end: split(s.end)!,
  past: s.end! <= now,
  // A shift that starts after their last day covers nobody.
  active: s.active && !(leaveEnd(s.leavesOn) && s.start! >= leaveEnd(s.leavesOn)!),
  leavesOn: s.leavesOn,
});

export function crisisRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);

  async function week(tx: Tx, monday: string | null): Promise<OnCallWeek> {
    const t = await nowLocal(tx);
    const start = monday ?? t.monday;
    const from = `${start}T00:00`;
    const to = `${addDays(start, 7)}T00:00`;
    const rows = await tx
      .select({ id: onCallShifts.id, staffId: staff.id, name: staff.name, active: staff.active, leavesOn: staff.leavesOn, start: local(onCallShifts.startsAt), end: local(onCallShifts.endsAt) })
      .from(onCallShifts)
      .innerJoin(staff, eq(staff.id, onCallShifts.staffId))
      .where(and(lt(onCallShifts.startsAt, at({ day: addDays(start, 7), time: "00:00" })), gt(onCallShifts.endsAt, at({ day: start, time: "00:00" }))))
      .orderBy(asc(onCallShifts.startsAt));
    const shifts = rows.map((s) => shiftOut(s, t.now));
    const leaving = new Map(rows.map((s) => [s.id, leaveEnd(s.leavesOn)]));
    // Gaps that still matter: nobody on call between now and the end of the week.
    // A deactivated person's shift is a gap: the line only rings active staff. A leaver covers up to the end of their last day.
    const gaps: OnCallWeek["gaps"] = [];
    let cursor = from;
    for (const s of shifts.filter((x) => x.active)) {
      if (stamp(s.start) > cursor) gaps.push({ start: split(cursor)!, end: s.start });
      const ends = [stamp(s.end), leaving.get(s.id)].filter((x): x is string => !!x).sort()[0]!;
      if (ends > cursor) cursor = ends;
    }
    if (cursor < to) {
      // The last gap runs to the next shift, which can be in the next week, so it shows the real handoff and not midnight.
      const [after] = await tx
        .select({ start: local(onCallShifts.startsAt) })
        .from(onCallShifts)
        .where(gte(onCallShifts.startsAt, at({ day: addDays(start, 7), time: "00:00" })))
        .orderBy(asc(onCallShifts.startsAt))
        .limit(1);
      gaps.push({ start: split(cursor)!, end: split(after?.start ?? to)! });
    }
    const [current] = await tx
      .select({ id: onCallShifts.id, staffId: staff.id, name: staff.name, active: staff.active, leavesOn: staff.leavesOn, start: local(onCallShifts.startsAt), end: local(onCallShifts.endsAt) })
      .from(onCallShifts)
      .innerJoin(staff, eq(staff.id, onCallShifts.staffId))
      .where(and(sql`${onCallShifts.startsAt} <= now()`, gt(onCallShifts.endsAt, sql`now()`), stillWorking));
    return {
      week: start,
      shifts,
      gaps: gaps.filter((g) => stamp(g.end) > t.now),
      now: current ? shiftOut(current, t.now) : null,
      today: split(t.now)!,
    };
  }

  // CRISIS-01. ?week=<a Monday>, or this week.
  r.get("/on-call", async (c) => {
    const w = c.req.query("week");
    const monday = w && /^\d{4}-\d{2}-\d{2}$/.test(w) && new Date(`${w}T00:00:00Z`).getUTCDay() === 1 ? w : null;
    return c.json(await inTenant(c, (tx) => week(tx, monday)));
  });

  // CRISIS-01: replaces the week's shifts that have not ended. Ended shifts stay as they were.
  r.put("/on-call", async (c) => {
    const input = parseOnCallWeek(await c.req.json().catch(() => null));
    const body = await inTenant(c, async (tx) => {
      const t = await nowLocal(tx);
      const from = `${input.week}T00:00`;
      const to = `${addDays(input.week, 7)}T00:00`;
      for (const [i, s] of input.shifts.entries()) {
        if (stamp(s.start) < from || stamp(s.start) >= to) throw new Invalid(`Shift ${i + 1} starts outside this week`);
        if (stamp(s.end) <= t.now) throw new Invalid(`Shift ${i + 1} has already ended. A past shift cannot be added`);
      }
      const ids = [...new Set(input.shifts.map((s) => s.staffId))];
      if (ids.length) {
        const found = await tx.select({ id: staff.id }).from(staff).where(and(inArray(staff.id, ids), eq(staff.active, true)));
        if (found.length !== ids.length) throw new Invalid("Choose active staff members for every shift");
      }
      await tx
        .delete(onCallShifts)
        .where(and(sql`${onCallShifts.startsAt} >= ${at({ day: input.week, time: "00:00" })}`, lt(onCallShifts.startsAt, at({ day: addDays(input.week, 7), time: "00:00" })), gt(onCallShifts.endsAt, sql`now()`)));
      try {
        // A savepoint, so a refused overlap comes back as a message and not a broken transaction.
        await tx.transaction(async (sp) => {
          for (const s of input.shifts) await sp.insert(onCallShifts).values({ staffId: s.staffId, startsAt: at(s.start), endsAt: at(s.end), createdBy: c.var.userId });
        });
      } catch (e) {
        if (pgCode(e) === "23P01") throw new Invalid("A shift overlaps one that has ended or one in the next week: one person is on call at a time");
        throw e;
      }
      await tx.insert(auditEvents).values(audit(c, "update", "on_call", null, null, { week: input.week, shifts: input.shifts.length }));
      return week(tx, input.week);
    });
    return c.json(body);
  });

  // CRISIS-02, CRISIS-04, CRISIS-05. ?view=open|all  ?bcba=<staff id>  ?client=<client id>  ?mine=1 (the reader took them)  ?sort= one of CRISIS_CALL_SORTS  ?size=  ?page=  ?recent=1 (the last few days, unpaged).
  r.get("/crisis-calls", async (c) => {
    const view = CRISIS_CALL_VIEWS.find((v) => v === c.req.query("view")) ?? "open";
    const bcba = c.req.query("bcba");
    const client = c.req.query("client");
    const recent = c.req.query("recent") === "1";
    const mine = c.req.query("mine") === "1" ? c.var.userId : undefined;
    const page = Math.max(1, Number.parseInt(c.req.query("page") ?? "1", 10) || 1);
    // A list inside a record sends no size.
    const size = c.req.query("size") ? listSize(c.req.query("size")) : CRISIS_CALLS_PAGE;
    const sort = listSort(c.req.query("sort"), CRISIS_CALL_SORTS, CRISIS_CALL_SORT_START);
    const body = await inTenant(c, async (tx): Promise<CrisisCallList> => {
      const scope: SQL | undefined = and(
        bcba && UUID.test(bcba) ? eq(clients.bcbaId, bcba) : undefined,
        client && UUID.test(client) ? eq(crisisCalls.clientId, client) : undefined,
        mine ? eq(crisisCalls.takenBy, mine) : undefined,
        recent ? gt(crisisCalls.receivedAt, sql`now() - make_interval(days => ${RECENT_CALL_DAYS})`) : undefined,
      );
      const count = async (v: CrisisCallView) => {
        const [n] = await tx
          .select({ n: sql<number>`count(*)::int` })
          .from(crisisCalls)
          .innerJoin(clients, eq(clients.id, crisisCalls.clientId))
          .where(and(scope, v === "open" ? openFollowUp : undefined));
        return n!.n;
      };
      const counts = Object.fromEntries(await Promise.all(CRISIS_CALL_VIEWS.map(async (v) => [v, await count(v)] as const))) as Record<CrisisCallView, number>;
      const pages = recent ? 1 : Math.max(1, Math.ceil(counts[view] / size));
      const q = callsQuery(tx, readerOf(c))
        .where(and(scope, view === "open" ? openFollowUp : undefined))
        .orderBy(
          sql`${{
            received: sql`${crisisCalls.receivedAt}`,
            client: sql`lower(${clients.firstName} || ' ' || ${clients.lastName})`,
            caller: sql`lower(${crisisCalls.caller})`,
            outcome: sql`${crisisCalls.outcome}::text`,
            taker: sql`lower(${takers.name})`,
            follow: sql`case when ${openFollowUp} then 0 when ${crisisCalls.followUp} <> 'none' then 1 end`,
          }[sort.key]} ${sql.raw(sort.down ? "desc" : "asc")} nulls last`,
          desc(crisisCalls.receivedAt),
          desc(crisisCalls.createdAt),
        );
      const rows = recent ? await q : await q.limit(size).offset((Math.min(page, pages) - 1) * size);
      await tx.insert(auditEvents).values(audit(c, "view", "crisis_call", null, client && UUID.test(client) ? client : null, { list: view, recent, count: rows.length }));
      return { items: rows.map(callOut), counts, page: Math.min(page, pages), pages };
    });
    return c.json(body);
  });

  // CRISIS-02: log a call. The plan the caller needed is opened beside the form first (CRISIS-03).
  r.post("/crisis-calls", async (c) => {
    const input = parseCrisisCall(await c.req.json().catch(() => null));
    const call = await inTenant(c, async (tx) => {
      const t = await nowLocal(tx);
      const received = stamp(input.receivedAt);
      if (received > t.now) throw new Invalid("The call time cannot be in the future");
      if (input.receivedAt.day < addDays(t.today, -LATE_LOG_DAYS)) throw new Invalid(`A call can be logged up to ${LATE_LOG_DAYS} days after it came in`);
      if (input.emergencyCalledAt) {
        if (input.outcome !== "emergency") throw new Invalid("A call with a 911 time ended with 911 called");
        if (stamp(input.emergencyCalledAt) > t.now) throw new Invalid("The 911 time cannot be in the future");
      }
      const [client] = await tx.select({ id: clients.id }).from(clients).where(eq(clients.id, input.clientId));
      if (!client) throw new Invalid("Choose the individual");
      const people = [...new Set([input.takenBy, input.followUpStaffId].filter((x): x is string => x !== null))];
      const found = await tx.select({ id: staff.id }).from(staff).where(and(inArray(staff.id, people), eq(staff.active, true)));
      if (found.length !== people.length) throw new Invalid("Choose active staff members");
      // CRISIS-06: a call from the phone line is logged once.
      if (input.phoneCallId) {
        const [phone] = await tx.select({ logged: phoneCalls.crisisCallId }).from(phoneCalls).where(eq(phoneCalls.id, input.phoneCallId)).for("update");
        if (!phone) throw new Invalid("That phone call was not found");
        if (phone.logged) throw new Invalid("That phone call is already logged");
      }
      const [row] = await tx
        .insert(crisisCalls)
        .values({
          clientId: input.clientId,
          takenBy: input.takenBy,
          receivedAt: at(input.receivedAt),
          minutes: input.minutes,
          caller: input.caller,
          callerLanguage: input.callerLanguage ?? null,
          concerns: input.concerns,
          stepsUsed: input.stepsUsed ?? [],
          emergencyCalledAt: input.emergencyCalledAt ? at(input.emergencyCalledAt) : null,
          situation: input.situation,
          actions: input.actions,
          outcome: input.outcome,
          followUp: input.followUp,
          followUpStaffId: input.followUpStaffId,
          followUpNote: input.followUpNote,
          createdBy: c.var.userId,
        })
        .returning({ id: crisisCalls.id });
      if (input.phoneCallId) await tx.update(phoneCalls).set({ crisisCallId: row!.id }).where(eq(phoneCalls.id, input.phoneCallId));
      // CRISIS-04: a follow-up task is a task, on the person's My tasks, due the day after the call.
      if (input.followUp === "task" && input.followUpStaffId) {
        await crisisFollowUpTask(tx, { id: row!.id, clientId: input.clientId, staffId: input.followUpStaffId, note: input.followUpNote, day: input.receivedAt.day }, c.var.userId);
      }
      await tx.insert(auditEvents).values(audit(c, "create", "crisis_call", row!.id, input.clientId, { outcome: input.outcome, followUp: input.followUp, ...(input.phoneCallId ? { phoneLine: true } : {}) }));
      const [out] = await callsQuery(tx, readerOf(c)).where(eq(crisisCalls.id, row!.id));
      return callOut(out!);
    });
    return c.json(call, 201);
  });

  // CRISIS-04: the follow-up is done. Done stays done.
  r.post("/crisis-calls/:id/follow-up-done", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const call = await inTenant(c, async (tx) => {
      const [k] = await tx.select().from(crisisCalls).where(eq(crisisCalls.id, id));
      if (!k) return null;
      if (k.followUp === "none") throw new Invalid("This call has no follow-up");
      if (k.followUpDoneAt === null) {
        await tx.update(crisisCalls).set({ followUpDoneAt: sql`now()` }).where(eq(crisisCalls.id, id));
        // CRISIS-04: its task is done too. One the reader cannot see is marked by the worker.
        const [task] = await tx.select({ id: tasks.id }).from(tasks).where(and(eq(tasks.crisisCallId, id), isNull(tasks.doneAt)));
        if (task) await finishTask(tx, task.id, c.var.userId, "");
        await tx.insert(auditEvents).values(audit(c, "update", "crisis_call", id, k.clientId, { followUp: "done" }));
      }
      const [out] = await callsQuery(tx, readerOf(c)).where(eq(crisisCalls.id, id));
      return callOut(out!);
    });
    return call ? c.json(call) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // The client picker on the call screen: every client not discharged, where they are, whether they are
  // the reader's own, and whether they have a plan to open.
  r.get("/crisis-clients", async (c) => {
    const me = c.var.userId;
    const items = await inTenant(c, async (tx): Promise<CrisisClientRow[]> => {
      const rows = await tx
        .select({
          id: clients.id,
          firstName: clients.firstName,
          lastName: clients.lastName,
          uci: clients.uci,
          city: clients.city,
          facility: facilities.name,
          mine: me ? sql<boolean>`(${onNow(me)})` : sql<boolean>`false`,
        })
        .from(clients)
        .leftJoin(facilities, eq(facilities.id, clients.facilityId))
        .where(ne(clients.status, "discharged"))
        .orderBy(asc(clients.lastName), asc(clients.firstName));
      const finals = await tx.select({ clientId: plans.clientId, sections: plans.sections }).from(plans).where(eq(plans.status, "final"));
      const withPlan = new Set(finals.filter((p) => (p.sections as PlanSectionTemplate[]).some((s) => s.onCard)).map((p) => p.clientId));
      await tx.insert(auditEvents).values(audit(c, "view", "client", null, null, { list: "crisis", count: rows.length }));
      return rows.map((x) => ({ ...x, plan: withPlan.has(x.id) }));
    });
    return c.json({ items });
  });

  /**
   * CRISIS-04: who to send, in the order to ask: the consultants on the team, whoever is on call next, then the BCBA.
   * Active people only, each once, and never the reader.
   */
  async function goersFor(tx: Tx, clientId: string, bcba: CrisisClient["bcba"], me: string | null): Promise<CrisisGoer[]> {
    const person = { id: staff.id, name: staff.name, phone: staff.phone };
    const team = await tx
      .selectDistinct(person)
      .from(clientTeam)
      .innerJoin(staff, eq(staff.id, clientTeam.staffId))
      .where(and(eq(clientTeam.clientId, clientId), ne(clientTeam.role, "bcba"), sql`(${clientTeam.endedOn} is null or ${clientTeam.endedOn} > current_date)`, stillWorking))
      .orderBy(asc(staff.name));
    const next = await tx
      .select(person)
      .from(onCallShifts)
      .innerJoin(staff, eq(staff.id, onCallShifts.staffId))
      .where(and(gt(onCallShifts.startsAt, sql`now()`), stillWorking, me ? ne(staff.id, me) : undefined))
      .orderBy(asc(onCallShifts.startsAt))
      .limit(1);
    const all: CrisisGoer[] = [
      ...team.map((p) => ({ ...p, why: "team" as const })),
      ...next.map((p) => ({ ...p, why: "next" as const })),
      ...(bcba ? [{ ...bcba, why: "bcba" as const }] : []),
    ];
    return all.filter((p, i) => p.id !== me && all.findIndex((x) => x.id === p.id) === i);
  }

  // CRISIS-03: the client's plan for a crisis, their card and their last calls, beside the call form. D-97: with
  // where they are and who to call back, for whoever is on the call.
  r.get("/crisis-clients/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", "No individual with that ID");
    const body = await inTenant(c, async (tx): Promise<CrisisClient | null> => {
      const [client] = await tx
        .select({ id: clients.id, firstName: clients.firstName, lastName: clients.lastName, uci: clients.uci, status: clients.status })
        .from(clients)
        .where(eq(clients.id, id));
      if (!client) return null;
      const [place] = await tx
        .select({
          // Not grouped: a group with every column empty comes back as null.
          addressLine: clients.addressLine,
          city: clients.city,
          zip: clients.zip,
          facility: { name: facilities.name, type: facilities.type, phone: facilities.phone, addressLine: facilities.addressLine, city: facilities.city, zip: facilities.zip },
          bcba: { id: staff.id, name: staff.name, phone: staff.phone },
        })
        .from(clients)
        .leftJoin(facilities, eq(facilities.id, clients.facilityId))
        .leftJoin(staff, eq(staff.id, clients.bcbaId))
        .where(eq(clients.id, id));
      const { facility, bcba, ...home } = place!;
      const finals = await tx.select({ id: plans.id, type: plans.type, sections: plans.sections }).from(plans).where(and(eq(plans.clientId, id), eq(plans.status, "final")));
      const best = finals
        .filter((p) => (p.sections as PlanSectionTemplate[]).some((s) => s.onCard))
        .sort((a, b) => PLAN_TYPES.indexOf(a.type) - PLAN_TYPES.indexOf(b.type))[0];
      const plan = best ? await loadDetail(tx, best.id) : null;
      const [card] = await tx
        .select({ shortCode: cards.shortCode })
        .from(cards)
        .where(and(eq(cards.clientId, id), eq(cards.kind, "qr_card"), isNull(cards.deactivatedAt)))
        .limit(1);
      const calls = await callsQuery(tx, readerOf(c)).where(eq(crisisCalls.clientId, id)).orderBy(desc(crisisCalls.receivedAt), desc(crisisCalls.createdAt)).limit(5);
      // CRISIS-02: who the caller may be, for "Who called", and the phone to call back on. Only the people this reader may see.
      const people = await contactsOf(tx, id);
      const contacts = (people ? shareableContacts(people, c.var.roles).items : []).map(({ id: cid, name, relationship, detail, phone, language }) => ({ id: cid, name, relationship, detail, phone, language }));
      const goers = await goersFor(tx, id, bcba, c.var.userId ?? null);
      await tx.insert(auditEvents).values(audit(c, "view", "client", id, id, { screen: "crisis", plan: plan?.id ?? null }));
      return { client, plan, card: card ?? null, calls: calls.map(callOut), contacts, home, facility, bcba, goers };
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", "No individual with that ID");
  });

  return r;
}

