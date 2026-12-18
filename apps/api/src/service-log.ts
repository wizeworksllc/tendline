// VISIT-16: a visit with a signed note as one PDF in the agency's look. Read
// like the note itself (same roles, same client scope) and audited as an
// export (PLAT-03). The file name holds the visit's day, never the client, and
// the PDF's title is "Service log". GET /visits/:id/goals gives the visit's goal
// data for the staff visit page (GOAL-03).
import { Hono, type Context } from "hono";
import { agencySettings, auditEvents, withTenant, type Db, type Tx } from "@tendline/db";
import { ROLE_ACCESS, type NoteAnswer, type NoteField, type VisitGoalValues } from "@tendline/contracts";
import { goalValue } from "@tendline/domain";
import { serviceLogPdf, type AgencyArt } from "@tendline/documents";
import { serviceLogPdfWords, staffFormat, terms, type Lang, type ServiceLogPdfWords } from "@tendline/i18n";
import { sql } from "drizzle-orm";
import { audit } from "./audit.ts";
import { visitGoalsFor } from "./goals.ts";
import { type Env, fail, UUID, zoneOf } from "./http.ts";
import { load } from "./session-notes.ts";
import { visitDetail } from "./visits.ts";

const NOT_FOUND = "Not found";

/** "45 s", "2 min 05 s", "1 h 02 min". */
function lasted(seconds: number): string {
  if (seconds < 60) return `${seconds} s`;
  const m = Math.floor(seconds / 60);
  if (m < 60) return `${m} min ${String(seconds % 60).padStart(2, "0")} s`;
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")} min`;
}

/** One answer as text, as the staff visit page shows it. */
function answer(a: NoteAnswer | undefined, kind: NoteField["kind"], w: ServiceLogPdfWords): string {
  if (a === undefined) return w.noAnswer;
  if (Array.isArray(a)) return a.length ? a.join(" · ") : kind === "plan_steps" ? w.noneUsed : kind === "behaviors" ? w.noneSeen : w.noAnswer;
  if (typeof a === "boolean") return a ? w.yes : w.no;
  return String(a).trim() || w.noAnswer;
}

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
    // Billing reads a note's billing fields only (roles doc); the log prints the whole note.
    const wholeNote = c.var.roles.some((role) => {
      const a = ROLE_ACCESS.session_notes[role];
      return a !== undefined && a.can.includes("read") && a.scope !== "billing_fields";
    });
    if (!wholeNote) return fail(c, 403, "FORBIDDEN", "The service log holds the whole note, which your role does not read");
    const lang: Lang = c.req.query("lang") === "es" ? "es" : "en";
    const made = await inTenant(c, async (tx) => {
      const [l, v] = await Promise.all([load(tx, id), visitDetail(tx, id)]);
      if (!l || !v) return null;
      if (!l.note?.signedAt || !l.template) return "unsigned" as const;
      const w = serviceLogPdfWords(lang);
      const words = terms(lang);
      const f = staffFormat(lang);
      const day = (v.checkIn ?? v.scheduledStart).day;
      const goals = (await visitGoalsFor(tx, id, v.client.id, v.service.kind)).filter((g) => g.taken);
      const approved = v.history.findLast((h) => h.decision === "approved" || h.decision === "auto_approved");
      const signed = l.note.signed ? { day: l.note.signed.slice(0, 10), time: l.note.signed.slice(11, 16) } : null;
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
          ...(v.checkIn
            ? [[w.checkIn, `${f.clock(v.checkIn.time)} · ${w.how(v.checkInMethod ? words.checkInMethod[v.checkInMethod] : "", v.manualReasonCode ? words.manualReason[v.manualReasonCode] : null)}`] as [string, string]]
            : []),
          ...(v.checkOut ? [[w.checkOut, f.clock(v.checkOut.time)] as [string, string]] : []),
          [w.verification, v.verification === "flagged" ? w.flagged(flags) : w.verified],
          [w.units, v.units === null ? "–" : `${v.units} ${words.unit[v.service.unit]}`],
          [w.consultant, v.staff.name],
        ],
        sections: [
          { title: w.note, rows: l.template.fields.map((field): [string, string] => [field.label, answer(l.note!.answers[field.key], field.kind, w)]) },
          ...(v.behaviors.length
            ? [{ title: w.behaviors, rows: v.behaviors.map((b): [string, string] => [b.behavior, b.count === 0 && b.seconds === 0 ? w.noneCounted : `${w.times(b.count)}${b.seconds ? w.lasted(lasted(b.seconds)) : ""}`]) }]
            : []),
          ...(goals.length
            ? [
                {
                  title: w.goals,
                  rows: goals.map((g): [string, string] => {
                    const value = goalValue(g.goal.method, g.data, v.minutes);
                    const shown = value ? `${Number.isInteger(value.value) ? value.value : value.value.toFixed(1)}${words.goalUnit[g.goal.method]}` : "–";
                    return [g.goal.name, `${shown} · ${words.goalMethod[g.goal.method]}`];
                  }),
                },
              ]
            : []),
          {
            title: w.signed,
            rows: [
              [w.signed, signed ? w.signedBy(l.note.signerName ?? v.staff.name, f.date(signed.day), f.clock(signed.time)) : "–"],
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
    if (made === "unsigned") return fail(c, 400, "NOTE_NOT_SIGNED", "The service log is ready once the note is signed");
    return c.body(made.bytes as Uint8Array<ArrayBuffer>, 200, {
      "content-type": "application/pdf",
      "content-disposition": `${c.req.query("download") === "1" ? "attachment" : "inline"}; filename="service-log-${made.day}.pdf"`,
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    });
  });

  return r;
}
