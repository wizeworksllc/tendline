// The service log (VISIT-09, APPR-01, D-127): the billable record of a visit.
// After check-out its consultant submits it with Submit visit. It goes to
// review, or approves itself when the agency allows it, and a sent-back visit
// is submitted again the same way. The visit's note has nothing to do with it:
// a visit is submitted and billed with or without one.
import { Hono, type Context } from "hono";
import { and, asc, eq, inArray, ne, or, sql } from "drizzle-orm";
import { approvals, auditEvents, authorizations, facilities, visits, withTenant, type Db, type Tx } from "@tendline/db";
import { VISIT_OPEN_STATUSES, type Impact, type ImpactLine, type NoteField, type ServiceLogDetails, type ServiceLogLocation, type ServiceLogLocationChoice, type VisitDetail, type VisitSummary } from "@tendline/contracts";
import { fieldFormat, submitImpactWords, terms } from "@tendline/i18n";
import { readerLang } from "./ai.ts";
import { audit } from "./audit.ts";
import { agencyRules } from "./holidays.ts";
import { type Env, fail, UUID, zoneOf } from "./http.ts";
import { noteStateOf } from "./individual-notes.ts";
import { Invalid, parseServiceLogDetails, parseServiceLogLocation } from "./parse.ts";
import { tripOf } from "./trips.ts";
import { logFormOf, openTemplateId } from "./service-log-templates.ts";
import { placeNeedsWords, unfinishedLogFields } from "@tendline/domain";
import { ownOnly, placeOf, rowsQuery, summaryOut, visitDetail } from "./visits.ts";

/** VISIT-27 to VISIT-29: a log says where the service was and what was done before it is submitted. Throws naming what is missing. */
export function mustBeWhole(location: ServiceLogLocation | null, fields: readonly NoteField[], details: ServiceLogDetails): asserts location is ServiceLogLocation {
  if (!location) throw new Invalid("Choose the location before you submit the visit");
  if (placeNeedsWords(location)) throw new Invalid(location.place === "other" ? "Write where the visit was before you submit it" : "Write where in the community before you submit the visit");
  const missing = unfinishedLogFields(fields, details);
  if (missing.length) throw new Invalid(`Finish ${missing.map((f) => f.label).join(", ")} on the service log before you submit the visit`);
}

/** The visit, ready to submit, or a refusal naming why not. Its own consultant submits it; one whose times were typed, the office too (D-170). */
async function submittable(c: Context<Env>, tx: Tx, id: string): Promise<VisitDetail | null> {
  const v = await visitDetail(tx, id);
  if (!v) return null;
  const typedByOffice = v.checkInMethod === "typed" && !ownOnly(c);
  if (c.var.userId && c.var.userId !== v.staff.id && !typedByOffice) throw new Invalid(`Only ${v.staff.name}, who did this visit, can submit it`);
  if (v.status === "submitted") throw new Invalid("This visit is already waiting for review");
  if (v.status !== "in_progress" && v.status !== "sent_back") throw new Invalid(v.status === "scheduled" ? "Check in to the visit first" : v.status === "cancelled" || v.status === "missed" ? "This visit did not take place, so it has nothing to submit" : "This visit is already submitted");
  if (!v.checkOut) throw new Invalid("Check out of the visit before you submit it");
  mustBeWhole(v.serviceLogLocation, v.serviceLogForm.fields, v.serviceLogDetails);
  return v;
}

/**
 * APPR-01: a visit approves itself when the agency allows it, every check
 * passed, and the client is past the first visits a supervisor reviews. A
 * sent-back visit never does: a person asked for the change.
 */
async function approvesItself(tx: Tx, v: VisitSummary): Promise<boolean> {
  if (v.status !== "in_progress") return false;
  const rules = await agencyRules(tx);
  if (!rules.autoApprove || v.verification !== "verified" || v.flags.length) return false;
  if (!rules.reviewFirstVisits) return true;
  const [done] = await tx
    .select({ n: sql<number>`count(*)::int` })
    .from(visits)
    .where(and(eq(visits.clientId, v.client.id), ne(visits.id, v.id), inArray(visits.status, ["approved", "billed", "locked"])));
  return done!.n >= rules.reviewFirstVisits;
}

export function visitSubmitRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);
  const visitId = (c: Context<Env>) => {
    const id = c.req.param("id");
    return id && UUID.test(id) ? id : null;
  };

  // VISIT-26: where the service took place, and the facilities to choose from. One chosen before it closed stays in the list.
  r.get("/visits/:id/service-log/location", async (c) => {
    const id = visitId(c);
    if (!id) return fail(c, 404, "NOT_FOUND", "Not found");
    const body = await inTenant(c, async (tx): Promise<ServiceLogLocationChoice | null> => {
      const [row] = await rowsQuery(tx, eq(visits.id, id));
      if (!row) return null;
      const v = summaryOut(row);
      const location = v.serviceLogLocation;
      const chosen = location?.facility?.id;
      const list = await tx
        .select({ id: facilities.id, name: facilities.name })
        .from(facilities)
        .where(chosen ? or(eq(facilities.active, true), eq(facilities.id, chosen)) : eq(facilities.active, true))
        .orderBy(asc(facilities.name));
      await tx.insert(auditEvents).values(audit(c, "view", "visit", id, v.client.id, { serviceLogPlace: true }));
      return { location, facilities: list };
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", "Not found");
  });

  // VISIT-26: the consultant says where the service took place, from check-in until the visit is submitted.
  r.put("/visits/:id/service-log/location", async (c) => {
    const id = visitId(c);
    if (!id) return fail(c, 404, "NOT_FOUND", "Not found");
    const raw = await c.req.json().catch(() => null);
    const body = await inTenant(c, async (tx): Promise<VisitDetail | null> => {
      const [row] = await rowsQuery(tx, eq(visits.id, id));
      if (!row) return null;
      const v = summaryOut(row);
      if (c.var.userId !== v.staff.id) throw new Invalid(`Only ${v.staff.name}, who did this visit, can choose its location`);
      if (v.status === "scheduled") throw new Invalid("Check in to the visit first");
      if (!(VISIT_OPEN_STATUSES as readonly string[]).includes(v.status)) throw new Invalid("This visit is submitted, so its location is locked");
      const input = parseServiceLogLocation(raw);
      const facilityId = input.place === "facility" ? await placeOf(tx, "facility", input.facilityId) : null;
      await tx
        .update(visits)
        .set({ serviceLogPlace: input.place, serviceLogFacilityId: facilityId, serviceLogPlaceDetail: input.place === "facility" ? null : (input.detail ?? null), updatedAt: new Date(), updatedBy: c.var.userId })
        .where(eq(visits.id, id));
      await tx.insert(auditEvents).values(audit(c, "update", "visit", id, v.client.id, { serviceLogPlace: input.place }));
      return visitDetail(tx, id);
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", "Not found");
  });

  // VISIT-27: the consultant's words on the service log, from check-in until the visit is submitted.
  r.put("/visits/:id/service-log/details", async (c) => {
    const id = visitId(c);
    if (!id) return fail(c, 404, "NOT_FOUND", "Not found");
    const raw = await c.req.json().catch(() => null);
    const body = await inTenant(c, async (tx): Promise<VisitDetail | null> => {
      const [row] = await rowsQuery(tx, eq(visits.id, id));
      if (!row) return null;
      const v = summaryOut(row);
      if (c.var.userId !== v.staff.id) throw new Invalid(`Only ${v.staff.name}, who did this visit, can write its service log`);
      if (v.status === "scheduled") throw new Invalid("Check in to the visit first");
      if (!(VISIT_OPEN_STATUSES as readonly string[]).includes(v.status)) throw new Invalid("This visit is submitted, so its service log is locked");
      const { answers, ...words } = parseServiceLogDetails(raw, (await logFormOf(tx, row)).fields);
      await tx
        .update(visits)
        .set({ ...words, serviceLogAnswers: answers, updatedAt: new Date(), updatedBy: c.var.userId })
        .where(eq(visits.id, id));
      // The words themselves never go in the audit trail.
      await tx.insert(auditEvents).values(audit(c, "update", "visit", id, v.client.id, { serviceLogDetails: true }));
      return visitDetail(tx, id);
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", "Not found");
  });

  // What submitting will do, for the confirm dialog (components.md, ConsequenceDialog).
  // It holds no client details, only the visit's own checks and numbers, so it is not audited.
  r.get("/visits/:id/submit/impact", async (c) => {
    const id = visitId(c);
    if (!id) return fail(c, 404, "NOT_FOUND", "Not found");
    const lang = await readerLang(db, c);
    const flagWords = terms(lang).visitFlag;
    const body = await inTenant(c, async (tx): Promise<Impact | null> => {
      const v = await submittable(c, tx, id);
      if (!v) return null;
      const w = submitImpactWords(lang, v.staff.id === c.var.userId);
      const auto = await approvesItself(tx, v);
      const units = v.units ? w.units(v.units, v.service.unit) : null;
      const trip = await tripOf(tx, { kind: "visit", id });
      const note = (await noteStateOf(tx, [id])).get(id);
      const lines: ImpactLine[] = [
        { tone: "main", result: w.locks, detail: v.status === "sent_back" ? w.resubmits : w.cantChange },
        auto ? { tone: "main", result: w.approved, detail: w.passed(units) } : { tone: "main", result: w.toReview, detail: w.billedAfter },
      ];
      if (v.flags.length) {
        lines.push({
          tone: "resolve",
          result: w.flagged(v.flags.length),
          detail: w.supervisorLooks(v.flags.map((f) => flagWords[f.code]).join(". "), v.flags.length),
        });
      }
      if (v.status === "in_progress" && trip && trip.claimedMiles > 0) {
        lines.push({
          tone: "main",
          result: w.milesForPay(trip.claimedMiles.toFixed(1)),
          detail: w.milesLocked(trip.amountCents !== null ? fieldFormat(lang).money(trip.amountCents) : null),
        });
      }
      if (note === "draft") lines.push({ tone: "none", result: w.noteDraft, detail: w.noteDraftText });
      lines.push({ tone: "none", result: w.nothingElse, detail: w.timesStay(units) });
      return { lines };
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", "Not found");
  });

  // Submit the service log. It goes to review, or is approved automatically (APPR-01).
  r.post("/visits/:id/submit", async (c) => {
    const id = visitId(c);
    if (!id) return fail(c, 404, "NOT_FOUND", "Not found");
    const body = await inTenant(c, async (tx): Promise<VisitDetail | null> => {
      const v = await submittable(c, tx, id);
      if (!v) return null;
      const auto = await approvesItself(tx, v);
      // VISIT-06: a submit made offline keeps the moment it happened.
      const when = c.var.replayAt ?? new Date();
      await tx
        .update(visits)
        .set({
          status: auto ? "approved" : "submitted",
          submittedAt: when,
          submittedBy: c.var.userId,
          // VISIT-26: a location taken from the booking is written down with the log.
          serviceLogPlace: v.serviceLogLocation!.place,
          serviceLogFacilityId: v.serviceLogLocation!.facility?.id ?? null,
          // VISIT-28: the log keeps the version it was submitted on.
          serviceLogTemplateId: await openTemplateId(tx, id),
          updatedAt: new Date(),
          updatedBy: c.var.userId,
        })
        .where(eq(visits.id, id));
      if (auto) {
        await tx.insert(approvals).values({ visitId: id, decision: "auto_approved", comment: null, decidedBy: null });
        const [row] = await tx.select({ units: visits.units, authorizationId: visits.authorizationId }).from(visits).where(eq(visits.id, id));
        if (row?.units) await tx.update(authorizations).set({ unitsUsed: sql`${authorizations.unitsUsed} + ${row.units}` }).where(eq(authorizations.id, row.authorizationId));
      }
      await tx.insert(auditEvents).values(audit(c, "update", "visit", id, v.client.id, { status: auto ? "approved" : "submitted", submitted: true }));
      return visitDetail(tx, id);
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", "Not found");
  });

  return r;
}
