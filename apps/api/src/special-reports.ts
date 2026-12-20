// Special incident reports to a Regional Center (QA-05, QA-06, D-102). Title
// 17 §54327: tell the center within 24 hours of learning of an incident, and
// send the written report within 48. An incident whose reporter ticked any of
// "Did any of these happen?" starts a report, To confirm. Only the office
// (Owner, Operations) reads one, confirms it or says it is not needed, and
// records each step: the first report, the written report, other agencies
// told, updates, and a withdrawal. Row-level security (migration 0171) keeps
// everyone else out. Tendline never sends a report: the office does, and
// records it here.
import { Hono, type Context } from "hono";
import { asc, eq, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { auditEvents, clients, incidentKinds, incidents, specialReportEntries, specialReports, staff, withTenant, type Db, type Tx } from "@tendline/db";
import {
  SIR_AGENCIES,
  SIR_HOW,
  SIR_MAX,
  SPECIAL_REPORT_SENT_DAYS,
  type SirHow,
  type SirNext,
  type SirSent,
  type SpecialReport,
  type SpecialReportCenter,
  type SpecialReportEntry,
  type SpecialReportList,
  type SpecialReportRow,
  type SpecialReportState,
} from "@tendline/contracts";
import { audit } from "./audit.ts";
import { fail, UUID, zoneOf, type Env } from "./http.ts";
import { kindOut, reviewsAll } from "./incidents.ts";
import { asBody, Invalid, isoDate, oneOf, optionalText } from "./parse.ts";
import { at, local, split, viewerNow } from "./time.ts";

const NOT_FOUND = "No special report with that ID";
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const deciders = alias(staff, "decider");
const firsts = alias(staff, "first_by");
const senders = alias(staff, "sent_by");
const withdrawers = alias(staff, "withdrawn_by");

/** The step the office takes next, from where the report stands. */
export function nextOf(r: { state: SpecialReportState; firstAt: Date | null; sentAt: Date | null }): SirNext {
  if (r.state === "to_confirm") return "confirm";
  if (r.state !== "confirmed") return "none";
  if (!r.firstAt) return "first";
  if (!r.sentAt) return "written";
  return "updates";
}

/** D-102: start a report for an incident whose reporter ticked any answer and that names an individual. The clocks start when it was reported. */
export async function startFlagged(tx: Tx, incidentId: string): Promise<void> {
  await tx.execute(sql`
    insert into app.special_reports (incident_id, learned_at)
    select i.id, i.reported_at from app.incidents i
     where i.id = ${incidentId} and i.client_id is not null and cardinality(coalesce(i.sir_answers, '{}')) > 0
    on conflict do nothing`);
}

/**
 * The centers the report goes to: the one that manages the individual's case,
 * and any other that vendored a service they had on the day it happened.
 */
async function centersOf(tx: Tx, clientId: string | null, day: string): Promise<SpecialReportCenter[]> {
  if (!clientId) return [];
  const rows = await tx.execute<{ id: string; name: string; short_name: string | null; phone: string | null; fax: string | null; form_url: string | null; is_case: boolean; is_vendor: boolean }>(sql`
    select rc.id, rc.name, rc.short_name, rc.sir_phone as phone, rc.sir_fax as fax, rc.sir_form_url as form_url,
      rc.id = k.regional_center_id as is_case,
      exists (select 1 from app.authorizations a join app.vendor_services vs on vs.id = a.vendor_service_id
        where a.client_id = k.id and vs.regional_center_id = rc.id and a.start_date <= ${day}::date and a.end_date >= ${day}::date) as is_vendor
    from app.clients k join app.regional_centers rc on rc.id = k.regional_center_id
      or rc.id in (select vs.regional_center_id from app.authorizations a join app.vendor_services vs on vs.id = a.vendor_service_id
        where a.client_id = k.id and a.start_date <= ${day}::date and a.end_date >= ${day}::date)
    where k.id = ${clientId}
    order by (rc.id = k.regional_center_id) desc, rc.name`);
  return rows.map((c) => ({
    id: c.id,
    name: c.name,
    shortName: c.short_name,
    roles: [...(c.is_case ? (["case"] as const) : []), ...(c.is_vendor ? (["vendor"] as const) : [])],
    phone: c.phone,
    fax: c.fax,
    formUrl: c.form_url,
  }));
}

/** An incident's special report, for the office. Null when it has none, or the reader is not the office (the table's policy). */
export async function specialOf(tx: Tx, incidentId: string): Promise<SpecialReport | null> {
  const [row] = await tx
    .select({
      r: specialReports,
      learned: local(specialReports.learnedAt),
      firstDue: local(sql`${specialReports.learnedAt} + interval '24 hours'`),
      writtenDue: local(sql`${specialReports.learnedAt} + interval '48 hours'`),
      decided: local(specialReports.decidedAt),
      first: local(specialReports.firstAt),
      sent: local(specialReports.sentAt),
      withdrawn: local(specialReports.withdrawnAt),
      decider: deciders.name,
      firstBy: { id: firsts.id, name: firsts.name },
      sentBy: { id: senders.id, name: senders.name },
      withdrawer: withdrawers.name,
      clientId: incidents.clientId,
      day: sql<string>`to_char(${incidents.occurredAt} at time zone app.viewer_zone(), 'YYYY-MM-DD')`,
    })
    .from(specialReports)
    .innerJoin(incidents, eq(incidents.id, specialReports.incidentId))
    .leftJoin(deciders, eq(deciders.id, specialReports.decidedBy))
    .leftJoin(firsts, eq(firsts.id, specialReports.firstBy))
    .leftJoin(senders, eq(senders.id, specialReports.sentBy))
    .leftJoin(withdrawers, eq(withdrawers.id, specialReports.withdrawnBy))
    .where(eq(specialReports.incidentId, incidentId));
  if (!row) return null;
  const r = row.r;
  const by = alias(staff, "entry_by");
  const entries = await tx
    .select({ e: specialReportEntries, at: local(specialReportEntries.at), by: { id: by.id, name: by.name } })
    .from(specialReportEntries)
    .innerJoin(by, eq(by.id, specialReportEntries.by))
    .where(eq(specialReportEntries.reportId, r.id))
    .orderBy(asc(specialReportEntries.at), asc(specialReportEntries.createdAt));
  const sentOut = (how: SirHow | null, when: string | null, who: { id: string | null; name: string | null } | null, ref: string): SirSent | null =>
    how && when && who?.id ? { how, at: split(when)!, by: { id: who.id, name: who.name ?? "" }, ref } : null;
  const first = sentOut(r.firstHow, row.first, row.firstBy, r.firstRef);
  const sent = sentOut(r.sentHow, row.sent, row.sentBy, r.sentRef);
  return {
    id: r.id,
    state: r.state,
    next: nextOf(r),
    learnedAt: split(row.learned)!,
    firstDue: split(row.firstDue)!,
    writtenDue: split(row.writtenDue)!,
    decided: r.decidedAt ? { at: split(row.decided)!, by: row.decider ?? null, note: r.decidedNote } : null,
    first,
    sent: sent ? { ...sent, to: r.sentTo } : null,
    withdrawn: r.withdrawnAt && r.withdrawnHow ? { at: split(row.withdrawn)!, by: row.withdrawer ?? null, reason: r.withdrawnReason, how: r.withdrawnHow } : null,
    centers: await centersOf(tx, row.clientId, row.day),
    entries: entries.map(
      (x): SpecialReportEntry => ({ id: x.e.id, kind: x.e.kind, agency: x.e.agency, office: x.e.office, how: x.e.how, at: split(x.at)!, by: x.by, number: x.e.number, note: x.e.note }),
    ),
  };
}

/** Special reports still due, for the Incidents tab's count. Zero for anyone but the office (the table's policy). */
export async function specialDue(tx: Tx): Promise<number> {
  const [n] = await tx.select({ n: sql<number>`count(*)::int` }).from(specialReports).where(sql`${specialReports.state} = 'to_confirm' or (${specialReports.state} = 'confirmed' and ${specialReports.sentAt} is null)`);
  return n!.n;
}

/** The day, time and person a step was taken, as sent. */
function when(b: Record<string, unknown>) {
  const on = isoDate(b.on, "Day");
  if (typeof b.time !== "string" || !TIME.test(b.time)) throw new Invalid("Enter the time");
  if (typeof b.byId !== "string" || !UUID.test(b.byId)) throw new Invalid("Choose who did it");
  return { on, time: b.time, byId: b.byId };
}

const said = (v: unknown, missing: string, label: string, max: number) => {
  const s = optionalText(v, label, max);
  if (!s) throw new Invalid(missing);
  return s;
};

export function specialReportRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);
  const office = (c: Context<Env>) => reviewsAll(c.var.roles) && !!c.var.userId;

  /** A step's time: on the agency's clock, not ahead of now, and a person who works here. */
  async function stepAt(tx: Tx, w: { on: string; time: string; byId: string }) {
    const [ok] = await tx.execute<{ future: boolean; known: boolean }>(sql`
      select ${at(w.on, w.time)} > now() + interval '5 minutes' as future,
        exists (select 1 from app.staff s where s.id = ${w.byId}) as known`);
    if (ok!.future) throw new Invalid("A step is recorded after it is taken. Check the day and time");
    if (!ok!.known) throw new Invalid("Choose who did it");
    return at(w.on, w.time);
  }

  /** The report, its incident's client for the audit, and the reader's checks; null when there is none the reader sees. */
  async function load(tx: Tx, id: string) {
    const [row] = await tx.select({ r: specialReports, clientId: incidents.clientId }).from(specialReports).innerJoin(incidents, eq(incidents.id, specialReports.incidentId)).where(eq(specialReports.id, id));
    return row ?? null;
  }

  /** Run one change to a report and answer with the report as it now stands. */
  const step = (name: string, fn: (tx: Tx, was: NonNullable<Awaited<ReturnType<typeof load>>>, body: Record<string, unknown>, me: string) => Promise<void>) =>
    r.post(`/special-reports/:id/${name}`, async (c) => {
      if (!office(c)) return fail(c, 403, "FORBIDDEN", "Only Owner and Operations handle special incident reports");
      const id = c.req.param("id");
      if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
      const body = asBody(await c.req.json().catch(() => ({})));
      const out = await inTenant(c, async (tx) => {
        const was = await load(tx, id);
        if (!was) return null;
        await fn(tx, was, body, c.var.userId!);
        await tx.insert(auditEvents).values(audit(c, "update", "special_report", id, was.clientId, { step: name }));
        return specialOf(tx, was.r.incidentId);
      });
      return out ? c.json(out) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
    });

  // QA-05: Owner and Operations start one for an incident that names an individual and has none.
  r.post("/incidents/:id/special-report", async (c) => {
    if (!office(c)) return fail(c, 403, "FORBIDDEN", "Only Owner and Operations handle special incident reports");
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", "No incident with that ID");
    const out = await inTenant(c, async (tx) => {
      const [i] = await tx.select({ clientId: incidents.clientId, reportedAt: incidents.reportedAt }).from(incidents).where(eq(incidents.id, id));
      if (!i) return null;
      if (!i.clientId) throw new Invalid("A special incident report is about one individual. Name the individual on the incident first");
      const [made] = await tx.insert(specialReports).values({ incidentId: id, learnedAt: i.reportedAt }).onConflictDoNothing().returning({ id: specialReports.id });
      if (!made) throw new Invalid("This incident already has a special report");
      await tx.insert(auditEvents).values(audit(c, "create", "special_report", made.id, i.clientId));
      return specialOf(tx, id);
    });
    return out ? c.json(out, 201) : fail(c, 404, "NOT_FOUND", "No incident with that ID");
  });

  // QA-05: it is one: the steps start.
  step("confirm", async (tx, was, _b, me) => {
    if (was.r.state !== "to_confirm") throw new Invalid("This report is already decided");
    await tx.update(specialReports).set({ state: "confirmed", decidedAt: new Date(), decidedBy: me, decidedNote: "" }).where(eq(specialReports.id, was.r.id));
  });

  // QA-05: not needed, with the reason. The reporter is not told.
  step("not-needed", async (tx, was, b, me) => {
    if (was.r.state !== "to_confirm") throw new Invalid("This report is already decided");
    const reason = said(b.reason, "Say why it is not needed", "Reason", SIR_MAX.reason);
    await tx.update(specialReports).set({ state: "not_needed", decidedAt: new Date(), decidedBy: me, decidedNote: reason }).where(eq(specialReports.id, was.r.id));
  });

  // Undo either decision while nothing has been reported yet.
  step("undo", async (tx, was) => {
    if (was.r.state === "to_confirm" || was.r.state === "withdrawn" || was.r.firstAt) throw new Invalid("A report already made to the center stays as it is");
    await tx.update(specialReports).set({ state: "to_confirm", decidedAt: null, decidedBy: null, decidedNote: "" }).where(eq(specialReports.id, was.r.id));
  });

  // QA-06: the first report to the center, within 24 hours.
  step("first", async (tx, was, b) => {
    if (was.r.state !== "confirmed") throw new Invalid("Confirm it is a special incident first");
    if (was.r.firstAt) throw new Invalid("The first report is already recorded");
    const w = when(b);
    const how = oneOf(b.how, SIR_HOW, "How");
    const ref = optionalText(b.ref, "Who took it, or the confirmation number", SIR_MAX.ref) ?? "";
    await tx.update(specialReports).set({ firstHow: how, firstAt: await stepAt(tx, w), firstBy: w.byId, firstRef: ref }).where(eq(specialReports.id, was.r.id));
  });

  // QA-06: the written report sent, within 48 hours, to the centers it went to.
  step("sent", async (tx, was, b) => {
    if (was.r.state !== "confirmed") throw new Invalid("Confirm it is a special incident first");
    if (was.r.sentAt) throw new Invalid("The written report is already recorded as sent");
    const w = when(b);
    const how = oneOf(b.how, SIR_HOW, "How");
    const ref = optionalText(b.ref, "Who took it, or the confirmation number", SIR_MAX.ref) ?? "";
    const [i] = await tx.select({ clientId: incidents.clientId, day: sql<string>`to_char(${incidents.occurredAt} at time zone app.viewer_zone(), 'YYYY-MM-DD')` }).from(incidents).where(eq(incidents.id, was.r.incidentId));
    const centers = (await centersOf(tx, i!.clientId, i!.day)).map((x) => x.id);
    const to = b.sentTo === undefined ? centers : Array.isArray(b.sentTo) ? [...new Set(b.sentTo.map(String))] : [];
    if (!to.length || !to.every((x) => centers.includes(x))) throw new Invalid("Choose the centers it went to");
    await tx.update(specialReports).set({ sentHow: how, sentAt: await stepAt(tx, w), sentBy: w.byId, sentRef: ref, sentTo: to }).where(eq(specialReports.id, was.r.id));
  });

  // QA-06: another agency told, any time once confirmed; an update, once the written report went.
  step("entries", async (tx, was, b, me) => {
    if (was.r.state !== "confirmed") throw new Invalid("Confirm it is a special incident first");
    const kind = oneOf(b.kind, ["agency", "update"] as const, "Kind");
    const w = when(b);
    if (kind === "update") {
      if (!was.r.sentAt) throw new Invalid("An update follows the written report. Record that it was sent first");
      const how = oneOf(b.how, SIR_HOW, "How");
      const note = said(b.note, "Say what was learned", "What was learned", SIR_MAX.note);
      await tx.insert(specialReportEntries).values({ reportId: was.r.id, kind, how, at: await stepAt(tx, w), by: w.byId, note, createdBy: me });
      return;
    }
    const agency = oneOf(b.agency, SIR_AGENCIES, "Agency");
    const office = optionalText(b.office, "Office", SIR_MAX.office) ?? "";
    if (agency === "other" && !office) throw new Invalid("Name the agency");
    const number = optionalText(b.number, "Report number", SIR_MAX.number) ?? "";
    await tx.insert(specialReportEntries).values({ reportId: was.r.id, kind, agency, office, at: await stepAt(tx, w), by: w.byId, number, createdBy: me });
  });

  // QA-06: withdrawn, with the reason and how the center was told.
  step("withdraw", async (tx, was, b) => {
    if (was.r.state !== "confirmed" || !was.r.firstAt) throw new Invalid("Only a report already made to the center is withdrawn. Undo the decision instead");
    const w = when(b);
    const how = oneOf(b.how, SIR_HOW, "How");
    const reason = said(b.reason, "Say why it is withdrawn", "Reason", SIR_MAX.reason);
    await tx.update(specialReports).set({ state: "withdrawn", withdrawnAt: await stepAt(tx, w), withdrawnBy: w.byId, withdrawnHow: how, withdrawnReason: reason }).where(eq(specialReports.id, was.r.id));
  });

  // QA-05: the Special reports tab: still due, the soonest first, and those closed in the last 30 days.
  r.get("/special-reports", async (c) => {
    if (!office(c)) return fail(c, 403, "FORBIDDEN", "Only Owner and Operations handle special incident reports");
    const body = await inTenant(c, async (tx): Promise<SpecialReportList> => {
      const closed = sql`coalesce(${specialReports.sentAt}, ${specialReports.withdrawnAt})`;
      const due = sql`case when ${specialReports.state} = 'to_confirm' or ${specialReports.firstAt} is null then ${specialReports.learnedAt} + interval '24 hours'
        when ${specialReports.sentAt} is null then ${specialReports.learnedAt} + interval '48 hours' end`;
      const rows = await tx
        .select({
          r: specialReports,
          kind: incidentKinds,
          client: { id: clients.id, firstName: clients.firstName, lastName: clients.lastName },
          day: sql<string>`to_char(${incidents.occurredAt} at time zone app.viewer_zone(), 'YYYY-MM-DD')`,
          due: local(due),
          dueIn: sql<number | null>`round(extract(epoch from (${due} - now())) / 60)::int`,
          closed: local(closed),
        })
        .from(specialReports)
        .innerJoin(incidents, eq(incidents.id, specialReports.incidentId))
        .innerJoin(incidentKinds, eq(incidentKinds.id, incidents.kindId))
        .leftJoin(clients, eq(clients.id, incidents.clientId))
        .where(
          sql`(${specialReports.state} = 'to_confirm' or (${specialReports.state} = 'confirmed' and ${specialReports.sentAt} is null))
            or ${closed} >= now() - make_interval(days => ${SPECIAL_REPORT_SENT_DAYS})`,
        )
        .orderBy(sql`${due} asc nulls last`, sql`${closed} desc nulls last`);
      const items = await Promise.all(
        rows.map(async (x): Promise<SpecialReportRow & { open: boolean }> => {
          const centers = await centersOf(tx, x.client?.id ?? null, x.day);
          const next = nextOf(x.r);
          return {
            id: x.r.id,
            incidentId: x.r.incidentId,
            kind: kindOut(x.kind),
            client: x.client?.id ? { id: x.client.id, firstName: x.client.firstName ?? "", lastName: x.client.lastName ?? "", named: true } : null,
            centers: centers.map((k) => k.shortName ?? k.name),
            state: x.r.state,
            next,
            due: next === "confirm" || next === "first" || next === "written" ? split(x.due) : null,
            dueInMinutes: next === "confirm" || next === "first" || next === "written" ? x.dueIn : null,
            closedAt: split(x.closed),
            open: next === "confirm" || next === "first" || next === "written",
          };
        }),
      );
      if (items.length) await tx.insert(auditEvents).values(audit(c, "view", "special_report", null, null, { list: "special_reports", count: items.length }));
      const [now] = await tx.execute<{ now: string }>(sql`select ${viewerNow} as now`);
      const strip = (x: SpecialReportRow & { open: boolean }): SpecialReportRow => {
        const row: SpecialReportRow & { open?: boolean } = { ...x };
        delete row.open;
        return row;
      };
      return { now: split(now!.now)!, due: items.filter((x) => x.open).map(strip), sent: items.filter((x) => !x.open && x.state !== "not_needed").map(strip) };
    });
    return c.json(body);
  });

  return r;
}

