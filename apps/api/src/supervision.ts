// SUP-01 to SUP-03 (D-71): supervision. A supervisor logs each supervision;
// the agency sets the monthly target; each person who needs supervision (the
// Consultant role) has a month of delivered hours, supervised minutes and
// meetings against it. Owner and Operations see everyone; a BCBA sees and logs
// for their own team (staff.supervisor_id). Who was there and for how long is
// staff data. The client observed and the notes are client data, in their own
// table under the client's scope (0132), so a reader who does not see the
// client reads the minutes but not the notes.
import { Hono, type Context } from "hono";
import { eq, sql, type SQL } from "drizzle-orm";
import { agencySettings, auditEvents, supervisionNotes, supervisionPeople, supervisions, withTenant, type Db, type Tx } from "@tendline/db";
import {
  REPORT_MONTHS,
  SUPERVISION_KINDS,
  SUPERVISION_LIMITS,
  SUPERVISION_MODES,
  type MySupervision,
  type MySupervisionEntry,
  type MySupervisionMonth,
  type MySupervisionState,
  type StaffRole,
  type Supervision,
  type SupervisionInput,
  type SupervisionReport,
  type SupervisionRow,
  type SupervisionSettings,
  type SupervisionState,
} from "@tendline/contracts";
import { audit } from "./audit.ts";
import { type Env, fail, UUID, zoneOf } from "./http.ts";
import { asBody, id, Invalid, isoDate, oneOf, optionalText } from "./parse.ts";
import { previousMonth } from "@tendline/domain";
import { deliveredHours, reportMonth } from "./reports.ts";

const NOT_FOUND = "No supervision with that ID";

/** Owner and Operations see and log for everyone; anyone else, their own team. */
const office = (roles: readonly StaffRole[]) => roles.includes("owner") || roles.includes("operations");

const round1 = (n: number) => Math.round(n * 10) / 10;

function parseSupervision(raw: unknown): SupervisionInput {
  const b = asBody(raw);
  const ids = b.staffIds;
  if (!Array.isArray(ids) || ids.length === 0) throw new Invalid("Choose who was supervised");
  if (ids.length > SUPERVISION_LIMITS.people) throw new Invalid(`Choose ${SUPERVISION_LIMITS.people} people or fewer`);
  const staffIds = [...new Set(ids.map((x) => id(x, "person supervised")))];
  const kind = oneOf(b.kind, SUPERVISION_KINDS, "Kind");
  if (kind === "individual" && staffIds.length !== 1) throw new Invalid("Individual supervision is for one person. Choose group for more");
  if (kind === "group" && staffIds.length < 2) throw new Invalid("Group supervision is for two people or more. Choose individual for one");
  const mode = oneOf(b.mode, SUPERVISION_MODES, "Where");
  const day = isoDate(b.day, "Day");
  const [lo, hi] = SUPERVISION_LIMITS.minutes;
  const minutes = b.minutes;
  if (typeof minutes !== "number" || !Number.isInteger(minutes) || minutes < lo || minutes > hi) throw new Invalid(`Minutes must be a whole number from ${lo} to ${hi}`);
  const clientId = b.clientId === null || b.clientId === undefined || b.clientId === "" ? null : id(b.clientId, "individual observed");
  const notes = optionalText(b.notes, "Notes", SUPERVISION_LIMITS.notes);
  const supervisorId = b.supervisorId === undefined || b.supervisorId === null || b.supervisorId === "" ? undefined : id(b.supervisorId, "supervisor");
  return { staffIds, day, minutes, kind, mode, clientId, notes, ...(supervisorId ? { supervisorId } : {}) };
}

function parseSettings(raw: unknown): SupervisionSettings {
  const b = asBody(raw);
  const [pLo, pHi] = SUPERVISION_LIMITS.percent;
  const [mLo, mHi] = SUPERVISION_LIMITS.meetings;
  const percent = b.percent;
  if (typeof percent !== "number" || !Number.isFinite(percent) || percent < pLo || percent > pHi || Math.round(percent * 10) !== percent * 10) {
    throw new Invalid(`The share must be a number from ${pLo} to ${pHi}, with at most one decimal`);
  }
  const meetings = b.meetings;
  if (typeof meetings !== "number" || !Number.isInteger(meetings) || meetings < mLo || meetings > mHi) throw new Invalid(`Meetings must be a whole number from ${mLo} to ${mHi}`);
  return { percent, meetings };
}

export async function settingsOf(tx: Tx): Promise<SupervisionSettings> {
  const [row] = await tx.select({ percent: agencySettings.supervisionPercent, meetings: agencySettings.supervisionMeetings }).from(agencySettings);
  return { percent: row?.percent ?? 5, meetings: row?.meetings ?? 2 };
}

/** SUP-03: a person's month against the target. */
export function supervisionState(hours: number, minutes: number, meetings: number, target: SupervisionSettings): { targetMinutes: number; share: number | null; state: SupervisionState } {
  if (hours <= 0) return { targetMinutes: 0, share: null, state: "no_hours" };
  const targetMinutes = Math.ceil((hours * 60 * target.percent) / 100);
  const share = round1((minutes / (hours * 60)) * 100);
  return { targetMinutes, share, state: minutes >= targetMinutes && meetings >= target.meetings ? "met" : "short" };
}

/**
 * SUP-03 (D-85): the badge a consultant reads for their own month. A month still
 * running that is not met yet is on track while the minutes reach the share so
 * far, so only meetings are to come; behind when they do not.
 */
export function mySupervisionState(state: SupervisionState, minutes: number, targetMinutes: number, ended: boolean): MySupervisionState {
  if (state !== "short") return state;
  if (ended) return "short";
  return minutes >= targetMinutes ? "on_track" : "behind";
}

export function supervisionRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);

  /** The people the reader may log for: active staff with the Consultant role, their own team for a BCBA. */
  const peopleFor = async (tx: Tx, c: Context<Env>, teamOnly: boolean) => {
    const me = c.var.userId;
    const team = office(c.var.roles) && !teamOnly ? sql`true` : me ? sql`s.supervisor_id = ${me}` : sql`false`;
    return tx.execute<{ id: string; name: string; supervisor_id: string | null; supervisor_name: string | null }>(sql`
      select s.id, s.name, s.supervisor_id, b.name as supervisor_name
      from app.staff s left join app.staff b on b.id = s.supervisor_id
      where s.active and 'consultant' = any(s.roles) and ${team}
      order by s.name`);
  };

  /** Who can lead a supervision: active BCBAs for the office; only the reader otherwise. */
  const supervisorsFor = async (tx: Tx, c: Context<Env>) => {
    const me = c.var.userId;
    const who = office(c.var.roles) ? sql`'bcba' = any(roles)` : me ? sql`id = ${me}` : sql`false`;
    return tx.execute<{ id: string; name: string }>(sql`select id, name from app.staff where active and ${who} order by name`);
  };

  /** The supervisions the reader sees: all for the office; for a BCBA, those they led or that were for their team. */
  const seen = (c: Context<Env>): SQL => {
    const me = c.var.userId;
    if (office(c.var.roles)) return sql`true`;
    if (!me) return sql`false`;
    return sql`(v.supervisor_id = ${me} or exists (select 1 from app.supervision_people p join app.staff s on s.id = p.staff_id where p.supervision_id = v.id and s.supervisor_id = ${me}))`;
  };

  const logs = async (tx: Tx, c: Context<Env>, where: SQL): Promise<Supervision[]> => {
    const me = c.var.userId;
    const rows = await tx.execute<{
      id: string; day: string; minutes: number; kind: Supervision["kind"]; mode: Supervision["mode"];
      supervisor_id: string; supervisor_name: string; people: { id: string; name: string }[] | null;
      client_id: string | null; first_name: string | null; last_name: string | null; notes: string | null;
    }>(sql`
      select v.id, v.day::text as day, v.minutes, v.kind, v.mode, v.supervisor_id, b.name as supervisor_name,
        (select json_agg(json_build_object('id', s.id, 'name', s.name) order by s.name) from app.supervision_people p join app.staff s on s.id = p.staff_id where p.supervision_id = v.id) as people,
        n.client_id, cl.first_name, cl.last_name, n.notes
      from app.supervisions v
      join app.staff b on b.id = v.supervisor_id
      left join app.supervision_notes n on n.supervision_id = v.id
      left join app.clients cl on cl.id = n.client_id
      where ${seen(c)} and ${where}
      order by v.day desc, v.created_at desc`);
    return rows.map((x) => ({
      id: x.id,
      day: x.day,
      minutes: x.minutes,
      kind: x.kind,
      mode: x.mode,
      supervisor: { id: x.supervisor_id, name: x.supervisor_name },
      people: x.people ?? [],
      client: x.client_id && x.first_name !== null && x.last_name !== null ? { id: x.client_id, firstName: x.first_name, lastName: x.last_name } : null,
      notes: x.notes,
      canChange: office(c.var.roles) || (me !== null && x.supervisor_id === me),
    }));
  };

  /** Checks the people, the supervisor and the client against what the reader may name; returns who leads it. */
  const check = async (tx: Tx, c: Context<Env>, input: SupervisionInput): Promise<string> => {
    const people = new Set((await peopleFor(tx, c, false)).map((x) => x.id));
    if (input.staffIds.some((x) => !people.has(x))) throw new Invalid(office(c.var.roles) ? "Choose people with the Consultant role" : "Choose people on your team");
    const leaders = (await supervisorsFor(tx, c)).map((x) => x.id);
    const supervisorId = input.supervisorId ?? (office(c.var.roles) && !c.var.roles.includes("bcba") ? undefined : c.var.userId ?? undefined);
    if (!supervisorId || !leaders.includes(supervisorId)) throw new Invalid(office(c.var.roles) ? "Choose the BCBA who led it" : "You can log only supervision you led");
    if (input.staffIds.includes(supervisorId)) throw new Invalid("The supervisor cannot supervise themselves");
    if (input.clientId) {
      const [cl] = await tx.execute<{ id: string }>(sql`select id from app.clients where id = ${input.clientId}`);
      if (!cl) throw new Invalid("Choose an individual you see, or none");
    }
    const [today] = await tx.execute<{ d: string }>(sql`select current_date::text as d`);
    if (input.day > today!.d) throw new Invalid("Log supervision on or after the day it happened");
    return supervisorId;
  };

  const saveDetail = async (tx: Tx, supervisionId: string, input: SupervisionInput) => {
    await tx.delete(supervisionPeople).where(eq(supervisionPeople.supervisionId, supervisionId));
    await tx.insert(supervisionPeople).values(input.staffIds.map((staffId) => ({ supervisionId, staffId })));
    // Row-level security narrows this to notes the reader sees; a note on a client they do not see stays.
    await tx.delete(supervisionNotes).where(eq(supervisionNotes.supervisionId, supervisionId));
    if (input.clientId || input.notes) {
      await tx
        .insert(supervisionNotes)
        .values({ supervisionId, clientId: input.clientId ?? null, notes: input.notes ?? null })
        .onConflictDoNothing({ target: [supervisionNotes.tenantId, supervisionNotes.supervisionId] });
    }
  };

  // SUP-01: log a supervision.
  r.post("/supervision", async (c) => {
    const input = parseSupervision(await c.req.json().catch(() => null));
    const body = await inTenant(c, async (tx) => {
      const supervisorId = await check(tx, c, input);
      const [made] = await tx
        .insert(supervisions)
        .values({ supervisorId, day: input.day, minutes: input.minutes, kind: input.kind, mode: input.mode, createdBy: c.var.userId, updatedBy: c.var.userId })
        .returning({ id: supervisions.id });
      await saveDetail(tx, made!.id, input);
      await tx.insert(auditEvents).values(audit(c, "create", "supervision", made!.id, input.clientId ?? null, { people: input.staffIds.length, minutes: input.minutes, kind: input.kind, mode: input.mode }));
      return (await logs(tx, c, sql`v.id = ${made!.id}`))[0]!;
    });
    return c.json(body, 201);
  });

  // SUP-01: change a supervision. The office, or the supervisor who led it.
  r.patch("/supervision/:id", async (c) => {
    const supervisionId = c.req.param("id");
    if (!UUID.test(supervisionId)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const input = parseSupervision(await c.req.json().catch(() => null));
    const body = await inTenant(c, async (tx) => {
      const [was] = await logs(tx, c, sql`v.id = ${supervisionId}`);
      if (!was) return null;
      if (!was.canChange) return "forbidden" as const;
      const supervisorId = await check(tx, c, { ...input, supervisorId: input.supervisorId ?? was.supervisor.id });
      await tx
        .update(supervisions)
        .set({ supervisorId, day: input.day, minutes: input.minutes, kind: input.kind, mode: input.mode, updatedAt: sql`now()`, updatedBy: c.var.userId })
        .where(eq(supervisions.id, supervisionId));
      await saveDetail(tx, supervisionId, input);
      await tx.insert(auditEvents).values(audit(c, "update", "supervision", supervisionId, input.clientId ?? null, { people: input.staffIds.length, minutes: input.minutes, kind: input.kind, mode: input.mode }));
      return (await logs(tx, c, sql`v.id = ${supervisionId}`))[0]!;
    });
    if (body === "forbidden") return fail(c, 403, "FORBIDDEN", "Only the supervisor who led it, Owner or Operations can change it");
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // SUP-01: remove a supervision logged by mistake.
  r.delete("/supervision/:id", async (c) => {
    const supervisionId = c.req.param("id");
    if (!UUID.test(supervisionId)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const done = await inTenant(c, async (tx) => {
      const [was] = await logs(tx, c, sql`v.id = ${supervisionId}`);
      if (!was) return null;
      if (!was.canChange) return "forbidden" as const;
      await tx.delete(supervisions).where(eq(supervisions.id, supervisionId));
      await tx.insert(auditEvents).values(audit(c, "update", "supervision", supervisionId, was.client?.id ?? null, { removed: true, people: was.people.length, minutes: was.minutes }));
      return "done" as const;
    });
    if (done === "forbidden") return fail(c, 403, "FORBIDDEN", "Only the supervisor who led it, Owner or Operations can remove it");
    return done ? c.body(null, 204) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // SUP-03 ?month=YYYY-MM&team=me: each person who needs supervision, then the month's log.
  r.get("/reports/supervision", async (c) => {
    const teamOnly = c.req.query("team") === "me";
    const body = await inTenant(c, async (tx): Promise<SupervisionReport> => {
      const m = await reportMonth(tx, c.req.query("month"));
      const target = await settingsOf(tx);
      const people = await peopleFor(tx, c, teamOnly);
      const hours = await deliveredHours(tx, m.month);
      const start = sql`${`${m.month}-01`}::date`;
      const inMonth = sql`v.day >= ${start} and v.day < (${start} + interval '1 month')`;
      const done = await tx.execute<{ staff_id: string; minutes: number; meetings: number }>(sql`
        select p.staff_id, sum(v.minutes)::int as minutes, count(*)::int as meetings
        from app.supervision_people p join app.supervisions v on v.id = p.supervision_id
        where ${inMonth}
        group by p.staff_id`);
      const by = new Map(done.map((d) => [d.staff_id, d]));
      const rows: SupervisionRow[] = people.map((x) => {
        const h = round1(hours.get(x.id) ?? 0);
        const minutes = by.get(x.id)?.minutes ?? 0;
        const meetings = by.get(x.id)?.meetings ?? 0;
        return {
          person: { id: x.id, name: x.name },
          supervisor: x.supervisor_id && x.supervisor_name ? { id: x.supervisor_id, name: x.supervisor_name } : null,
          hours: h,
          minutes,
          meetings,
          ...supervisionState(h, minutes, meetings, target),
        };
      });
      // Short first, then met, then no hours; by name within each.
      const order: Record<SupervisionState, number> = { short: 0, met: 1, no_hours: 2 };
      rows.sort((a, b) => order[a.state] - order[b.state] || a.person.name.localeCompare(b.person.name));
      const format = c.req.query("export");
      await tx.insert(auditEvents).values(
        audit(c, format === "csv" ? "export" : "view", "report", null, null, { report: "supervision", month: m.month, count: rows.length, ...(format === "csv" ? { format } : {}) }),
      );
      const canLog = office(c.var.roles) || c.var.roles.includes("bcba");
      const clients = canLog
        ? await tx.execute<{ id: string; first_name: string; last_name: string }>(sql`select id, first_name, last_name from app.clients where status = 'active' order by last_name, first_name`)
        : [];
      return {
        month: m.month,
        today: m.today,
        target,
        rows,
        logs: await logs(tx, c, inMonth),
        people: (await peopleFor(tx, c, false)).map((x) => ({ id: x.id, name: x.name })),
        supervisors: canLog ? [...(await supervisorsFor(tx, c))] : [],
        clients: clients.map((x) => ({ id: x.id, firstName: x.first_name, lastName: x.last_name })),
        canLog,
      };
    });
    return c.json(body);
  });

  // SUP-03 (D-85) ?month=YYYY-MM: the signed-in person's own supervision, this month and the ones before.
  r.get("/me/supervision", async (c) => {
    const me = c.var.userId;
    if (!me) return fail(c, 400, "VALIDATION", "Sign in to see your supervision");
    const body = await inTenant(c, async (tx): Promise<MySupervision> => {
      const m = await reportMonth(tx, c.req.query("month"));
      const current = m.today.slice(0, 7);
      const months = [current];
      while (months.length < REPORT_MONTHS) months.push(previousMonth(months.at(-1)!));
      const target = await settingsOf(tx);
      const done = await tx.execute<{ month: string; minutes: number; meetings: number }>(sql`
        select to_char(v.day, 'YYYY-MM') as month, sum(v.minutes)::int as minutes, count(*)::int as meetings
        from app.supervision_people p join app.supervisions v on v.id = p.supervision_id
        where p.staff_id = ${me} and v.day >= ${`${months.at(-1)}-01`}::date
        group by 1`);
      const by = new Map(done.map((d) => [d.month, d]));
      const rows: MySupervisionMonth[] = [];
      for (const month of months) {
        const hours = round1((await deliveredHours(tx, month, me)).get(me) ?? 0);
        const minutes = by.get(month)?.minutes ?? 0;
        const meetings = by.get(month)?.meetings ?? 0;
        const { targetMinutes, share, state } = supervisionState(hours, minutes, meetings, target);
        rows.push({ month, hours, minutes, targetMinutes, share, meetings, state: mySupervisionState(state, minutes, targetMinutes, month < current) });
      }
      // The client observed and the notes come through their own row-level security (0132): only for a client the reader sees.
      const start = sql`${`${m.month}-01`}::date`;
      const found = await tx.execute<{
        id: string; day: string; minutes: number; kind: MySupervisionEntry["kind"]; mode: MySupervisionEntry["mode"]; supervisor_id: string; supervisor_name: string;
        client_id: string | null; first_name: string | null; last_name: string | null; notes: string | null;
      }>(sql`
        select v.id, v.day::text as day, v.minutes, v.kind, v.mode, v.supervisor_id, b.name as supervisor_name, n.client_id, cl.first_name, cl.last_name, n.notes
        from app.supervisions v
        join app.supervision_people p on p.supervision_id = v.id and p.staff_id = ${me}
        join app.staff b on b.id = v.supervisor_id
        left join app.supervision_notes n on n.supervision_id = v.id
        left join app.clients cl on cl.id = n.client_id
        where v.day >= ${start} and v.day < (${start} + interval '1 month')
        order by v.day desc, v.created_at desc`);
      const entries: MySupervisionEntry[] = found.map((x) => ({
        id: x.id,
        day: x.day,
        minutes: x.minutes,
        kind: x.kind,
        mode: x.mode,
        supervisor: { id: x.supervisor_id, name: x.supervisor_name },
        client: x.client_id && x.first_name !== null && x.last_name !== null ? { id: x.client_id, firstName: x.first_name, lastName: x.last_name } : null,
        notes: x.notes,
      }));
      const shown = entries.filter((x) => x.client || x.notes).length;
      if (shown) await tx.insert(auditEvents).values(audit(c, "view", "supervision", null, null, { list: "mine", month: m.month, shown }));
      const [supervisor] = await tx.execute<{ id: string; name: string }>(sql`select b.id, b.name from app.staff s join app.staff b on b.id = s.supervisor_id where s.id = ${me}`);
      return {
        needed: c.var.roles.includes("consultant"),
        month: m.month,
        today: m.today,
        target,
        supervisor: supervisor ? { id: supervisor.id, name: supervisor.name } : null,
        months: rows,
        entries,
      };
    });
    return c.json(body);
  });

  // SUP-02: the monthly target.
  r.get("/settings/supervision", async (c) => c.json(await inTenant(c, settingsOf)));

  r.patch("/settings/supervision", async (c) => {
    const next = parseSettings(await c.req.json().catch(() => null));
    const body = await inTenant(c, async (tx) => {
      await tx
        .insert(agencySettings)
        .values({ supervisionPercent: next.percent, supervisionMeetings: next.meetings, updatedBy: c.var.userId })
        .onConflictDoUpdate({ target: agencySettings.tenantId, set: { supervisionPercent: next.percent, supervisionMeetings: next.meetings, updatedAt: sql`now()`, updatedBy: c.var.userId } });
      await tx.insert(auditEvents).values(audit(c, "update", "agency_settings", null, null, { part: "supervision", ...next }));
      return settingsOf(tx);
    });
    return c.json(body);
  });

  return r;
}
