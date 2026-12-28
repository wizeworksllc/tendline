// VISIT-16: a submitted visit's service log as one PDF in the agency's look.
// It holds no individual note (D-128) and nothing recorded for one: no behaviors, no goals (D-140). Read like the visit (same roles, same
// client scope) and audited as an export (PLAT-03). The file name holds the visit's day, never the client, and
// the PDF's title is "Service log". GET /visits/:id/goals gives the visit's goal
// data for the staff visit page (GOAL-03).
import { Hono, type Context } from "hono";
import { agencySettings, auditEvents, staff, visits, withTenant, type Db, type Tx } from "@tendline/db";
import { type NoteAnswer, type VisitGoalValues } from "@tendline/contracts";
import { goalValue, logAnswers } from "@tendline/domain";
import { serviceLogPdf, type AgencyArt } from "@tendline/documents";
import { logFieldLabel, logPlaceText, serviceLogPdfWords, staffFormat, terms, type Lang } from "@tendline/i18n";
import { eq, sql } from "drizzle-orm";
import { audit } from "./audit.ts";
import { visitGoalsFor } from "./goals.ts";
import { type Env, fail, UUID, zoneOf } from "./http.ts";
import { local } from "./time.ts";
import { visitDetail } from "./visits.ts";

const NOT_FOUND = "Not found";

export interface ServiceLogOptions {
  art: (c: Context, tx: Tx) => Promise<AgencyArt>;
  agencyName: (c: Context<Env>) => Promise<string>;
}

export function serviceLogRoutes(db: Db, opts: ServiceLogOptions) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);

  // GOAL-03: the goal data taken in this visit, for the visit page.
  r.get("/visits/:id/goals", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const body = await inTenant(c, async (tx): Promise<VisitGoalValues | null> => {
      const v = await visitDetail(tx, id);
      if (!v) return null;
      const taken = (await visitGoalsFor(tx, id, v.client.id, v.service.kind)).filter((g) => g.taken);
      await tx.insert(auditEvents).values(audit(c, "view", "visit", id, v.client.id, { goals: taken.length }));
      return {
        items: taken.map((g) => {
          const value = goalValue(g.goal.method, g.data, v.minutes);
          return { goal: g.goal, value: value?.value ?? null, of: value?.of ?? null };
        }),
      };
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  r.get("/visits/:id/service-log", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const lang: Lang = c.req.query("lang") === "es" ? "es" : "en";
    const made = await inTenant(c, async (tx) => {
      const v = await visitDetail(tx, id);
      if (!v) return null;
      const [sent] = await tx
        .select({ at: local(sql`${visits.submittedAt}`), by: sql<string | null>`(select s.name from ${staff} s where s.id = ${visits.submittedBy})` })
        .from(visits)
        .where(eq(visits.id, id));
      if (!sent?.at || !["submitted", "approved", "billed", "locked"].includes(v.status)) return "unsubmitted" as const;
      const w = serviceLogPdfWords(lang);
      const words = terms(lang);
      const f = staffFormat(lang);
      const day = (v.checkIn ?? v.scheduledStart).day;
      const approved = v.history.findLast((h) => h.decision === "approved" || h.decision === "auto_approved");
      const submitted = { day: sent.at.slice(0, 10), time: sent.at.slice(11, 16) };
      // VISIT-28: every field of the form the log was submitted on that has an answer.
      const answers = logAnswers(v.serviceLogDetails);
      const said = (a: NoteAnswer): string => (Array.isArray(a) ? a.join(", ") : typeof a === "boolean" ? (a ? w.yes : w.no) : String(a));
      const written = v.serviceLogForm.fields.flatMap((x): [string, string][] => (answers[x.key] === undefined ? [] : [[logFieldLabel(x, lang), said(answers[x.key]!)]]));
      const flags = v.flags.map((x) => words.visitFlag[x.code]).join("; ");
      const [s] = await tx.select({ legalName: agencySettings.legalName }).from(agencySettings);
      const today = (await tx.execute<{ today: string }>(sql`select app.viewer_today()::text as today`))[0]!.today;
      await tx.insert(auditEvents).values(audit(c, "export", "visit", id, v.client.id, { format: "pdf", serviceLog: true }));
      const bytes = await serviceLogPdf({
        agency: s?.legalName ?? (await opts.agencyName(c)),
        art: await opts.art(c, tx),
        facts: [
          [w.client, `${v.client.firstName} ${v.client.lastName}`],
          ...(v.client.uci ? [[w.uci, v.client.uci] as [string, string]] : []),
          [w.service, v.service.name],
          [w.day, f.longDay(day)],
          [w.booked, f.clockRange(v.scheduledStart.time, v.scheduledEnd.time)],
          ...(v.serviceLogLocation ? [[w.location, logPlaceText(v.serviceLogLocation, lang)] as [string, string]] : []),
          ...(v.checkIn
            ? [[w.checkIn, `${f.clock(v.checkIn.time)} · ${w.how(v.checkInMethod ? words.checkInMethod[v.checkInMethod] : "", v.manualReasonCode ? words.manualReason[v.manualReasonCode] : null)}`] as [string, string]]
            : []),
          ...(v.checkOut ? [[w.checkOut, f.clock(v.checkOut.time)] as [string, string]] : []),
          [w.verification, v.verification === "flagged" ? w.flagged(flags) : w.verified],
          [w.units, v.units === null ? "–" : `${v.units} ${words.unit[v.service.unit]}`],
          [w.consultant, v.staff.name],
        ],
        sections: [
          ...(written.length ? [{ title: w.details, rows: written }] : []),
          {
            title: w.submitted,
            rows: [
              [w.submitted, w.submittedBy(sent.by ?? v.staff.name, f.date(submitted.day), f.clock(submitted.time))],
              [w.approved, approved ? (approved.by ? w.approvedBy(approved.by.name, f.date(approved.at.day)) : w.approvedAuto(f.date(approved.at.day))) : w.notApproved],
            ],
          },
        ],
        printedOn: f.date(today),
        words: w,
      });
      return { bytes, day };
    });
    if (made === null) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    if (made === "unsubmitted") return fail(c, 400, "NOT_SUBMITTED", "The service log is ready once the visit is submitted");
    return c.body(made.bytes as Uint8Array<ArrayBuffer>, 200, {
      "content-type": "application/pdf",
      "content-disposition": `${c.req.query("download") === "1" ? "attachment" : "inline"}; filename="service-log-${made.day}.pdf"`,
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    });
  });

  return r;
}
