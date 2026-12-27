// Incidents and corrective actions (QA-01 to QA-03, D-76, D-79). Any staff
// member reports an incident; Owner, Operations and the reporter's supervisor
// review it; a corrective action is a task that points at its incident.
// Who sees what is row-level security (migration 0145). An incident can name
// a client, so it is client data: each read is audited, and a notice about
// one names who reported or reviewed it, never the client or the words.
import { Hono, type Context } from "hono";
import { and, asc, desc, eq, inArray, isNull, ne, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { auditEvents, clients, facilities, facilitySessions, incidentKinds, incidents, incidentStaff, notifications, staff, stillWorking, tasks, visits, withTenant, type Db, type Tx } from "@tendline/db";
import {
  INCIDENT_KIND_DEFAULTS,
  INCIDENT_MAX,
  INCIDENT_PAGE_SIZE,
  INCIDENT_SORTS,
  incidentSortStart,
  listSize,
  listSort,
  INCIDENT_VIEWS,
  SIR_ANSWERS,
  TASK_MAX,
  type CorrectiveAction,
  type Incident,
  type IncidentCounts,
  type IncidentKind,
  type IncidentKindInput,
  type IncidentInput,
  type IncidentList,
  type IncidentOptions,
  type IncidentRow,
  type IncidentView,
  type TaskState,
} from "@tendline/contracts";
import { audit } from "./audit.ts";
import { fail, UUID, zoneOf, type Env } from "./http.ts";
import { seesAllNames } from "./notifications.ts";
import { asBody, Invalid, isoDate, optionalText, requiredText } from "./parse.ts";
import { specialDue, specialOf, startFlagged } from "./special-reports.ts";
import { tellAssignee } from "./tasks.ts";
import { at, local, split, viewerNow } from "./time.ts";

const NOT_FOUND = "No incident with that ID";
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Text that must be there, with its own words when it is not. */
const said = (v: unknown, missing: string, label: string, max: number) => {
  const s = optionalText(v, label, max);
  if (!s) throw new Invalid(missing);
  return s;
};

/** QA-02: Owner and Operations review every incident (the same roles as app.reviews_all_incidents() in SQL). */
export const reviewsAll = (roles: readonly string[]) => roles.includes("owner") || roles.includes("operations");

const reporters = alias(staff, "reporter");
const reviewers = alias(staff, "reviewer");
const supervisors = alias(staff, "supervisor");

type KindRow = typeof incidentKinds.$inferSelect;
export const kindOut = (k: Pick<KindRow, "id" | "code" | "nameEn" | "nameEs" | "active">): IncidentKind => ({
  id: k.id,
  code: k.code,
  name: k.nameEn ? { en: k.nameEn, es: k.nameEs } : null,
  active: k.active,
});

/** The agency's kinds, the defaults put in on the first read (a new agency has none yet). */
export async function agencyKinds(tx: Tx): Promise<KindRow[]> {
  const rows = await tx.select().from(incidentKinds).orderBy(asc(incidentKinds.position), asc(incidentKinds.createdAt));
  if (rows.some((k) => k.code)) return rows;
  await tx
    .insert(incidentKinds)
    .values(INCIDENT_KIND_DEFAULTS.map((code, i) => ({ code, position: i + 1 })))
    .onConflictDoNothing();
  return tx.select().from(incidentKinds).orderBy(asc(incidentKinds.position), asc(incidentKinds.createdAt));
}

type Reader = { me: string | null; all: boolean; names: boolean };
const readerOf = (c: Context<Env>): Reader => ({ me: c.var.userId ?? null, all: reviewsAll(c.var.roles), names: seesAllNames(c.var.roles) });

/** CLIENT-01: a client in full for Owner, Operations, or the client's own BCBA or team; else initials. */
const namedFor = (r: Reader) => sql<boolean>`(${r.names}::boolean or ${clients.bcbaId} = ${r.me} or exists (
  select 1 from app.client_team ct where ct.client_id = ${clients.id} and ct.staff_id = ${r.me} and ct.ended_on is null))`;

const clientOut = (c: { id: string | null; firstName: string | null; lastName: string | null } | null, named: boolean | null) =>
  c?.id ? { id: c.id, firstName: c.firstName ?? "", lastName: c.lastName ?? "", named: named === true } : null;

const VIEW: Record<IncidentView, (me: string) => SQL> = {
  waiting: () => sql`${incidents.reviewedAt} is null`,
  reviewed: () => sql`${incidents.reviewedAt} is not null`,
  all: () => sql`true`,
  mine: (me) => sql`${incidents.reportedBy} = ${me}`,
};

/** Is the reader one who reviews this incident: the office, or the reporter's supervisor? Never the reporter. */
const reviewerOf = (r: Reader, reportedBy: string, supervisorId: string | null) => r.me !== reportedBy && (r.all || (r.me !== null && supervisorId === r.me));

const actionState = sql<TaskState>`case
  when ${tasks.doneAt} is not null then 'done'
  when ${tasks.dueOn} < app.viewer_today() then 'overdue'
  when ${tasks.dueOn} <= app.viewer_today() + 2 then 'due_soon'
  else 'open' end`;

/**
 * QA-02, QA-03: incidents waiting for the reader's review (the office's, or those of the people they
 * supervise, never their own), and (Owner, Operations) corrective actions past their day.
 */
export async function incidentCounts(tx: Tx, me: string | null, all: boolean): Promise<IncidentCounts & { reviews: boolean }> {
  const [n] = await tx.execute<{ waiting: number; overdue: number; reviews: boolean }>(sql`
    select
      (select count(*) from app.incidents i join app.staff s on s.id = i.reported_by
        where i.reviewed_at is null and i.reported_by is distinct from ${me}::uuid
          and (${all}::boolean or s.supervisor_id = ${me}::uuid))::int as waiting,
      (select count(*) from app.tasks t where t.incident_id is not null and t.done_at is null and t.due_on < app.viewer_today()
          and ${all}::boolean)::int as overdue,
      (${all}::boolean or exists (select 1 from app.staff s where s.supervisor_id = ${me}::uuid)) as reviews`);
  return { waiting: n!.waiting, overdueActions: n!.overdue, reviews: n!.reviews };
}

/** QA-01: the visit or facility session the person is checked into, so a report starts with who and where. */
async function underWayOf(tx: Tx, me: string | null): Promise<IncidentOptions["underWay"]> {
  if (!me) return null;
  const [v] = await tx
    .select({ clientId: visits.clientId, location: visits.locationType, facility: facilities.name })
    .from(visits)
    .leftJoin(facilities, eq(facilities.id, visits.facilityId))
    .where(and(eq(visits.staffId, me), eq(visits.status, "in_progress"), isNull(visits.checkOutAt)))
    .limit(1);
  if (v) return { clientId: v.clientId, location: v.location, facility: v.facility ?? null };
  const [s] = await tx
    .select({ facility: facilities.name })
    .from(facilitySessions)
    .innerJoin(facilities, eq(facilities.id, facilitySessions.facilityId))
    .where(and(eq(facilitySessions.staffId, me), eq(facilitySessions.status, "in_progress")))
    .limit(1);
  return s ? { clientId: null, location: "facility", facility: s.facility } : null;
}

export function incidentRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);

  async function one(tx: Tx, reader: Reader, id: string): Promise<Incident | null> {
    const [row] = await tx
      .select({
        i: incidents,
        occurred: local(incidents.occurredAt),
        reported: local(incidents.reportedAt),
        reviewed: local(incidents.reviewedAt),
        kind: incidentKinds,
        client: { id: clients.id, firstName: clients.firstName, lastName: clients.lastName },
        named: namedFor(reader),
        reporter: { id: reporters.id, name: reporters.name, supervisorId: reporters.supervisorId },
        reviewer: reviewers.name,
        supervisor: { id: supervisors.id, name: supervisors.name },
      })
      .from(incidents)
      .innerJoin(incidentKinds, eq(incidentKinds.id, incidents.kindId))
      .innerJoin(reporters, eq(reporters.id, incidents.reportedBy))
      .leftJoin(reviewers, eq(reviewers.id, incidents.reviewedBy))
      .leftJoin(supervisors, eq(supervisors.id, reporters.supervisorId))
      // The clients table's own policy hides a client the reader does not see.
      .leftJoin(clients, eq(clients.id, incidents.clientId))
      .where(eq(incidents.id, id));
    if (!row) return null;
    const people = await tx
      .select({ id: staff.id, name: staff.name })
      .from(incidentStaff)
      .innerJoin(staff, eq(staff.id, incidentStaff.staffId))
      .where(eq(incidentStaff.incidentId, id))
      .orderBy(asc(staff.name));
    const assignees = alias(staff, "assignee");
    const finishers = alias(staff, "finisher");
    const acts = await tx
      .select({ t: tasks, state: actionState, done: local(tasks.doneAt), assignee: { id: assignees.id, name: assignees.name }, finisher: finishers.name })
      .from(tasks)
      .innerJoin(assignees, eq(assignees.id, tasks.assigneeId))
      .leftJoin(finishers, eq(finishers.id, tasks.doneBy))
      .where(eq(tasks.incidentId, id))
      .orderBy(asc(tasks.dueOn), asc(tasks.createdAt));
    const i = row.i;
    // D-102: only the office reads a special report (the table's policy says the same).
    const special = reader.all ? await specialOf(tx, id) : null;
    const review = reviewerOf(reader, i.reportedBy, row.reporter.supervisorId);
    const open = i.reviewedAt === null;
    const actions: CorrectiveAction[] = acts.map((a) => ({
      id: a.t.id,
      what: a.t.title,
      assignee: a.assignee,
      dueOn: a.t.dueOn,
      state: a.state,
      done: a.t.doneAt ? { at: split(a.done)!, by: a.finisher ?? null, note: a.t.doneNote } : null,
      yours: a.t.assigneeId === reader.me,
      can: {
        finish: a.t.doneAt === null && (review || a.t.assigneeId === reader.me || a.t.createdBy === reader.me),
        remove: a.t.doneAt === null && (reader.all || a.t.createdBy === reader.me),
      },
    }));
    return {
      id: i.id,
      occurredAt: split(row.occurred)!,
      place: i.place,
      kind: kindOut(row.kind),
      client: clientOut(row.client, row.named),
      clientHidden: i.clientId !== null && !row.client?.id,
      staff: people,
      whatHappened: i.whatHappened,
      injuries: i.injuries,
      actionTaken: i.actionTaken,
      reportedBy: { id: row.reporter.id, name: row.reporter.name },
      reportedAt: split(row.reported)!,
      mine: i.reportedBy === reader.me,
      review: i.reviewedAt ? { at: split(row.reviewed)!, by: row.reviewer ?? null, note: i.reviewNote } : null,
      supervisor: row.supervisor?.id ? { id: row.supervisor.id, name: row.supervisor.name } : null,
      actions,
      sirAnswers: i.sirAnswers,
      special,
      can: { edit: open && (i.reportedBy === reader.me || reader.all), review, act: review, special: reader.all && !special && i.clientId !== null },
    };
  }

  /** QA-01: the body of a report, or of a change to one (only the fields sent). */
  function parseIncident(body: unknown, partial: boolean): Partial<IncidentInput> {
    const b = asBody(body);
    const out: Partial<IncidentInput> = {};
    if (!partial || b.occurredOn !== undefined || b.occurredTime !== undefined) {
      out.occurredOn = isoDate(b.occurredOn, "Day");
      if (typeof b.occurredTime !== "string" || !TIME.test(b.occurredTime)) throw new Invalid("Enter the time it happened");
      out.occurredTime = b.occurredTime;
    }
    if (!partial || b.place !== undefined) out.place = said(b.place, "Say where it happened", "Where", INCIDENT_MAX.place);
    if (!partial || b.kindId !== undefined) {
      if (typeof b.kindId !== "string" || !UUID.test(b.kindId)) throw new Invalid("Choose the kind of incident");
      out.kindId = b.kindId;
    }
    if (b.clientId !== undefined) {
      if (b.clientId !== null && b.clientId !== "" && (typeof b.clientId !== "string" || !UUID.test(b.clientId))) throw new Invalid("Choose the individual from the list");
      out.clientId = b.clientId || null;
    }
    if (b.staffIds !== undefined) {
      if (!Array.isArray(b.staffIds) || !b.staffIds.every((x) => typeof x === "string" && UUID.test(x))) throw new Invalid("Choose the staff from the list");
      out.staffIds = [...new Set(b.staffIds as string[])];
      if (out.staffIds.length > INCIDENT_MAX.staff) throw new Invalid(`Name up to ${INCIDENT_MAX.staff} staff`);
    }
    if (!partial || b.whatHappened !== undefined) out.whatHappened = said(b.whatHappened, "Say what happened", "What happened", INCIDENT_MAX.what);
    if (b.injuries !== undefined) out.injuries = optionalText(b.injuries, "Injuries", INCIDENT_MAX.injuries) ?? "";
    if (b.actionTaken !== undefined) out.actionTaken = optionalText(b.actionTaken, "What was done", INCIDENT_MAX.actionTaken) ?? "";
    if (b.sirAnswers !== undefined) {
      if (!Array.isArray(b.sirAnswers) || !b.sirAnswers.every((x) => SIR_ANSWERS.some((a) => a === x))) throw new Invalid("Choose from the list, or None of these");
      out.sirAnswers = SIR_ANSWERS.filter((a) => (b.sirAnswers as unknown[]).includes(a));
    }
    return out;
  }

  /** The kind is one of the agency's active kinds (or the one it already has), the client one the reader sees, the staff active. */
  async function check(tx: Tx, input: Partial<IncidentInput>, keepKind?: string) {
    if (input.kindId) {
      const [k] = await tx.select({ active: incidentKinds.active }).from(incidentKinds).where(eq(incidentKinds.id, input.kindId));
      if (!k || (!k.active && input.kindId !== keepKind)) throw new Invalid("Choose the kind of incident");
    }
    if (input.clientId) {
      const [client] = await tx.select({ id: clients.id }).from(clients).where(eq(clients.id, input.clientId));
      if (!client) throw new Invalid("Choose the individual from the list");
    }
    if (input.staffIds?.length) {
      const found = await tx.select({ id: staff.id }).from(staff).where(inArray(staff.id, input.staffIds));
      if (found.length !== input.staffIds.length) throw new Invalid("Choose the staff from the list");
    }
  }

  async function setStaff(tx: Tx, id: string, ids: string[]) {
    await tx.delete(incidentStaff).where(eq(incidentStaff.incidentId, id));
    if (ids.length) await tx.insert(incidentStaff).values(ids.map((staffId) => ({ incidentId: id, staffId })));
  }

  // QA-01: the kinds to choose from, active staff, and the clients the reader may name.
  r.get("/incidents/options", async (c) => {
    const body = await inTenant(c, async (tx): Promise<IncidentOptions> => {
      const kinds = (await agencyKinds(tx)).filter((k) => k.active).map(kindOut);
      const people = await tx.select({ id: staff.id, name: staff.name }).from(staff).where(stillWorking).orderBy(asc(staff.name));
      const list = await tx
        .select({ id: clients.id, firstName: clients.firstName, lastName: clients.lastName })
        .from(clients)
        .where(ne(clients.status, "discharged"))
        .orderBy(asc(clients.lastName), asc(clients.firstName));
      await tx.insert(auditEvents).values(audit(c, "view", "client", null, null, { list: "incident_options", count: list.length }));
      const [n] = await tx.execute<{ now: string }>(sql`select ${viewerNow} as now`);
      const me = c.var.userId ?? null;
      const [boss] = me
        ? await tx.select({ id: supervisors.id, name: supervisors.name }).from(staff).innerJoin(supervisors, eq(supervisors.id, staff.supervisorId)).where(eq(staff.id, me))
        : [];
      return { now: split(n!.now)!, kinds, people, clients: list, supervisor: boss ?? null, underWay: await underWayOf(tx, me) };
    });
    return c.json(body);
  });

  // QA-02, QA-03: incidents waiting for review, and corrective actions overdue, for Today and the sidebar.
  r.get("/incidents/counts", async (c) => {
    const reader = readerOf(c);
    const body = await inTenant(c, async (tx): Promise<IncidentCounts> => {
      const n = await incidentCounts(tx, reader.me, reader.all);
      return { waiting: n.waiting, overdueActions: n.overdueActions };
    });
    return c.json(body);
  });

  // QA-02. ?view=waiting|reviewed|mine  ?client=<id>  ?sort= one of INCIDENT_SORTS  ?size=  ?page=
  r.get("/incidents", async (c) => {
    const reader = readerOf(c);
    const view = INCIDENT_VIEWS.find((v) => v === c.req.query("view")) ?? "waiting";
    const client = c.req.query("client");
    const facility = c.req.query("facility");
    const page = Math.max(1, Number.parseInt(c.req.query("page") ?? "1", 10) || 1);
    // A list inside a record sends no size.
    const size = c.req.query("size") ? listSize(c.req.query("size")) : INCIDENT_PAGE_SIZE;
    const sort = listSort(c.req.query("sort"), INCIDENT_SORTS, incidentSortStart(view));
    const body = await inTenant(c, async (tx): Promise<IncidentList> => {
      const me = reader.me ?? "00000000-0000-0000-0000-000000000000";
      const scope = client && UUID.test(client) ? eq(incidents.clientId, client) : facility && UUID.test(facility) ? inArray(incidents.clientId, tx.select({ id: clients.id }).from(clients).where(eq(clients.facilityId, facility))) : undefined;
      const [n] = await tx
        .select(Object.fromEntries(INCIDENT_VIEWS.map((v) => [v, sql<number>`(count(*) filter (where ${VIEW[v](me)}))::int`])) as Record<IncidentView, SQL<number>>)
        .from(incidents)
        .where(scope);
      const counts = n as Record<IncidentView, number>;
      const pages = Math.max(1, Math.ceil(counts[view] / size));
      const rows = await tx
        .select({
          i: incidents,
          occurred: local(incidents.occurredAt),
          kind: incidentKinds,
          client: { id: clients.id, firstName: clients.firstName, lastName: clients.lastName },
          named: namedFor(reader),
          reporter: { id: reporters.id, name: reporters.name },
          open: sql<number>`(select count(*) from app.tasks t where t.incident_id = ${incidents.id} and t.done_at is null)::int`,
          myDue: sql<string | null>`(select min(t.due_on)::text from app.tasks t where t.incident_id = ${incidents.id} and t.done_at is null and t.assignee_id = ${me}::uuid)`,
          myState: sql<TaskState | null>`(select case when min(t.due_on) < app.viewer_today() then 'overdue' when min(t.due_on) <= app.viewer_today() + 2 then 'due_soon' else 'open' end
            from app.tasks t where t.incident_id = ${incidents.id} and t.done_at is null and t.assignee_id = ${me}::uuid having count(*) > 0)`,
        })
        .from(incidents)
        .innerJoin(incidentKinds, eq(incidentKinds.id, incidents.kindId))
        .innerJoin(reporters, eq(reporters.id, incidents.reportedBy))
        .leftJoin(clients, eq(clients.id, incidents.clientId))
        .where(and(scope, VIEW[view](me)))
        .orderBy(
          sql`${{
            kind: sql`lower(coalesce(${incidentKinds.nameEn}, ${incidentKinds.code}::text))`,
            when: sql`${incidents.occurredAt}`,
            client: sql`lower(${clients.firstName} || ' ' || ${clients.lastName})`,
            reporter: sql`lower(${reporters.name})`,
            state: sql`(${incidents.reviewedAt} is not null)`,
          }[sort.key]} ${sql.raw(sort.down ? "desc" : "asc")} nulls last`,
          desc(incidents.occurredAt),
          desc(incidents.id),
        )
        .limit(size)
        .offset((Math.min(page, pages) - 1) * size);
      if (rows.length) {
        await tx.insert(auditEvents).values(audit(c, "view", "incident", null, client && UUID.test(client) ? client : null, { list: view, count: rows.length }));
      }
      const items: IncidentRow[] = rows.map((x) => ({
        id: x.i.id,
        occurredAt: split(x.occurred)!,
        kind: kindOut(x.kind),
        client: clientOut(x.client, x.named),
        clientHidden: x.i.clientId !== null && !x.client?.id,
        reportedBy: x.reporter,
        reviewed: x.i.reviewedAt !== null,
        openActions: x.open,
        mine: x.i.reportedBy === reader.me,
        myAction: x.myDue && x.myState ? { dueOn: x.myDue, state: x.myState } : null,
      }));
      const { reviews } = await incidentCounts(tx, reader.me, reader.all);
      // The incidents' own policy keeps this to those the reader sees.
      const [held] = await tx
        .select({ n: sql<number>`count(*)::int` })
        .from(tasks)
        .innerJoin(incidents, eq(incidents.id, tasks.incidentId))
        .where(and(scope, eq(tasks.assigneeId, me), isNull(tasks.doneAt)));
      return { items, counts, page: Math.min(page, pages), pages, reviews, myActions: held!.n, specialDue: reader.all ? await specialDue(tx) : null };
    });
    return c.json(body);
  });

  r.get("/incidents/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const found = await inTenant(c, async (tx) => {
      const i = await one(tx, readerOf(c), id);
      if (i) await tx.insert(auditEvents).values(audit(c, "view", "incident", id, i.client?.id ?? null));
      return i;
    });
    return found ? c.json(found) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // QA-01: every staff member may report one. Those who review it hear that it came, and who sent it.
  r.post("/incidents", async (c) => {
    const me = c.var.userId;
    if (!me) return fail(c, 403, "FORBIDDEN", "Sign in as a staff member to report an incident");
    const input = parseIncident(await c.req.json().catch(() => null), false) as IncidentInput;
    const made = await inTenant(c, async (tx) => {
      await check(tx, input);
      const [row] = await tx
        .insert(incidents)
        .values({
          occurredAt: at(input.occurredOn, input.occurredTime),
          place: input.place,
          kindId: input.kindId,
          clientId: input.clientId ?? null,
          whatHappened: input.whatHappened,
          injuries: input.injuries ?? "",
          actionTaken: input.actionTaken ?? "",
          sirAnswers: input.sirAnswers ?? null,
          reportedBy: me,
        })
        .returning({ id: incidents.id, occurredAt: incidents.occurredAt });
      if (row!.occurredAt.getTime() > Date.now() + 5 * 60_000) throw new Invalid("An incident is reported after it happens. Check the day and time");
      await setStaff(tx, row!.id, input.staffIds ?? []);
      await startFlagged(tx, row!.id);
      const to = await tx
        .select({ id: staff.id })
        .from(staff)
        .where(and(ne(staff.id, me), stillWorking, sql`(${staff.roles} && array['owner', 'operations']::text[] or ${staff.id} = (select r.supervisor_id from app.staff r where r.id = ${me}))`));
      if (to.length) {
        await tx
          .insert(notifications)
          .values(to.map((p) => ({ staffId: p.id, kind: "incident_reported" as const, entityId: row!.id, dedupeKey: `incident_reported:${row!.id}:${p.id}` })))
          .onConflictDoNothing();
      }
      await tx.insert(auditEvents).values(audit(c, "create", "incident", row!.id, input.clientId ?? null, { staff: input.staffIds?.length ?? 0 }));
      return (await one(tx, readerOf(c), row!.id))!;
    });
    return c.json(made, 201);
  });

  // QA-01: the reporter or the office change a report until it is reviewed.
  r.patch("/incidents/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const input = parseIncident(await c.req.json().catch(() => null), true);
    const found = await inTenant(c, async (tx) => {
      const was = await one(tx, readerOf(c), id);
      if (!was) return null;
      if (!was.can.edit) throw new Invalid(was.review ? "A reviewed incident stays as it was reported" : "Only the person who reported it, or the office, can change it");
      await check(tx, input, was.kind.id);
      const set: Record<string, unknown> = {};
      if (input.occurredOn) set.occurredAt = at(input.occurredOn, input.occurredTime!);
      if (input.place !== undefined) set.place = input.place;
      if (input.kindId !== undefined) set.kindId = input.kindId;
      if (input.clientId !== undefined) set.clientId = input.clientId;
      if (input.whatHappened !== undefined) set.whatHappened = input.whatHappened;
      if (input.injuries !== undefined) set.injuries = input.injuries;
      if (input.actionTaken !== undefined) set.actionTaken = input.actionTaken;
      if (input.sirAnswers !== undefined) set.sirAnswers = input.sirAnswers;
      if (Object.keys(set).length) await tx.update(incidents).set(set as Partial<typeof incidents.$inferInsert>).where(eq(incidents.id, id));
      if (input.staffIds) await setStaff(tx, id, input.staffIds);
      await startFlagged(tx, id);
      await tx.insert(auditEvents).values(audit(c, "update", "incident", id, input.clientId ?? was.client?.id ?? null, { fields: Object.keys(input) }));
      return one(tx, readerOf(c), id);
    });
    return found ? c.json(found) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // QA-02: Owner, Operations or the reporter's supervisor mark it reviewed, with a note. The reporter hears who did.
  r.post("/incidents/:id/review", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const b = asBody((await c.req.json().catch(() => ({}))) ?? {});
    const note = optionalText(b.note, "Note", INCIDENT_MAX.reviewNote) ?? "";
    const found = await inTenant(c, async (tx) => {
      const was = await one(tx, readerOf(c), id);
      if (!was) return null;
      if (!was.can.review) {
        return was.reportedBy.id === c.var.userId ? "own" : "forbidden";
      }
      if (was.review) throw new Invalid("This incident is reviewed already");
      await tx.update(incidents).set({ reviewedAt: sql`now()`, reviewedBy: c.var.userId, reviewNote: note }).where(and(eq(incidents.id, id), isNull(incidents.reviewedAt)));
      await tx
        .insert(notifications)
        .values({ staffId: was.reportedBy.id, kind: "incident_reviewed", entityId: id, dedupeKey: `incident_reviewed:${id}` })
        .onConflictDoNothing();
      await tx.insert(auditEvents).values(audit(c, "update", "incident", id, was.client?.id ?? null, { reviewed: true }));
      return one(tx, readerOf(c), id);
    });
    if (found === "own") return fail(c, 403, "FORBIDDEN", "Someone else reviews an incident you reported");
    if (found === "forbidden") return fail(c, 403, "FORBIDDEN", "Owner, Operations or the reporter's supervisor review an incident");
    return found ? c.json(found) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // QA-03: those who review it add a corrective action: a task for someone, due on a day, that points at the incident.
  r.post("/incidents/:id/actions", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const b = asBody(await c.req.json().catch(() => null));
    const what = requiredText(b.what, "What to do", 1, TASK_MAX.title);
    const dueOn = isoDate(b.dueOn, "Due date");
    if (typeof b.assigneeId !== "string" || !UUID.test(b.assigneeId)) throw new Invalid("Choose who does it");
    const assigneeId = b.assigneeId;
    const found = await inTenant(c, async (tx) => {
      const was = await one(tx, readerOf(c), id);
      if (!was) return null;
      if (!was.can.act) return "forbidden";
      const [who] = await tx.select({ id: staff.id }).from(staff).where(and(eq(staff.id, assigneeId), stillWorking));
      if (!who) throw new Invalid("Choose an active staff member");
      const [task] = await tx.insert(tasks).values({ title: what, dueOn, assigneeId, incidentId: id, createdBy: c.var.userId }).returning({ id: tasks.id });
      await tellAssignee(tx, task!.id, assigneeId, c.var.userId);
      await tx.insert(auditEvents).values(audit(c, "create", "task", task!.id, null, { incident: id }));
      return one(tx, readerOf(c), id);
    });
    if (found === "forbidden") return fail(c, 403, "FORBIDDEN", "Owner, Operations or the reporter's supervisor add corrective actions");
    return found ? c.json(found, 201) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // QA-01: the agency's kinds, hidden ones too, for Settings. Anyone reads them; the office changes them.
  r.get("/incident-kinds", async (c) => {
    const body = await inTenant(c, async (tx) => ({ items: (await agencyKinds(tx)).map(kindOut) }));
    return c.json(body);
  });

  /** A kind the agency adds has a name in English, and in Spanish if it has one. */
  function parseKind(body: unknown, partial: boolean): IncidentKindInput {
    const b = asBody(body);
    const out: IncidentKindInput = {};
    if (!partial || b.nameEn !== undefined) out.nameEn = requiredText(b.nameEn, "Name", 1, INCIDENT_MAX.kindName);
    if (b.nameEs !== undefined) out.nameEs = optionalText(b.nameEs, "Spanish name", INCIDENT_MAX.kindName);
    if (b.active !== undefined) {
      if (typeof b.active !== "boolean") throw new Invalid("Active must be true or false");
      out.active = b.active;
    }
    return out;
  }

  r.post("/settings/incident-kinds", async (c) => {
    if (!reviewsAll(c.var.roles)) return fail(c, 403, "FORBIDDEN", "Owner or Operations change the list of incident kinds");
    const input = parseKind(await c.req.json().catch(() => null), false);
    const made = await inTenant(c, async (tx) => {
      const kinds = await agencyKinds(tx);
      if (kinds.some((k) => k.nameEn?.toLowerCase() === input.nameEn!.toLowerCase())) throw new Invalid("The list has a kind with that name already");
      const [row] = await tx
        .insert(incidentKinds)
        .values({ nameEn: input.nameEn!, nameEs: input.nameEs ?? null, position: Math.max(0, ...kinds.map((k) => k.position)) + 1 })
        .returning();
      await tx.insert(auditEvents).values(audit(c, "create", "incident_kind", row!.id, null));
      return kindOut(row!);
    });
    return c.json(made, 201);
  });

  // A default keeps the screens' words: it is only hidden or shown again.
  r.patch("/settings/incident-kinds/:id", async (c) => {
    if (!reviewsAll(c.var.roles)) return fail(c, 403, "FORBIDDEN", "Owner or Operations change the list of incident kinds");
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", "No incident kind with that ID");
    const input = parseKind(await c.req.json().catch(() => null), true);
    const found = await inTenant(c, async (tx) => {
      const [was] = await tx.select().from(incidentKinds).where(eq(incidentKinds.id, id));
      if (!was) return null;
      if (was.code && (input.nameEn !== undefined || input.nameEs !== undefined)) throw new Invalid("A kind the list starts with keeps its name. Hide it, and add your own");
      const [row] = await tx
        .update(incidentKinds)
        .set({ ...(input.nameEn !== undefined ? { nameEn: input.nameEn } : {}), ...(input.nameEs !== undefined ? { nameEs: input.nameEs } : {}), ...(input.active !== undefined ? { active: input.active } : {}) })
        .where(eq(incidentKinds.id, id))
        .returning();
      await tx.insert(auditEvents).values(audit(c, "update", "incident_kind", id, null, { fields: Object.keys(input) }));
      return kindOut(row!);
    });
    return found ? c.json(found) : fail(c, 404, "NOT_FOUND", "No incident kind with that ID");
  });

  return r;
}
