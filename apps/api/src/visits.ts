// Visits (VISIT-01, VISIT-04, VISIT-05): the office's day view, one visit, and
// booking, moving or cancelling a visit that has not started. Visits name a
// client, so every read and change writes an audit event (PLAT-03).
import { Hono, type Context } from "hono";
import { and, arrayOverlaps, asc, desc, eq, gte, inArray, isNotNull, lte, ne, or, sql, type SQL } from "drizzle-orm";
import { approvals, auditEvents, authorizations, cards, clientAvailability, clientPlaces, clients, facilities, holidays, individualNotes, invoiceLines, invoices, staff, vendorServices, visits, visitSeries, withTenant, type Db, type Tx } from "@tendline/db";
import {
  BOOKABLE_ROLES,
  booksOnlyOwn,
  listSize,
  VISIT_DONE_STATUSES,
  VISIT_OPEN_STATUSES,
  VISIT_RANGE_MAX_DAYS,
  VISIT_SORT_START,
  VISIT_STATUSES,
  sortRows,
  pageRows,
  listSort,
  VISIT_SORTS,
  VISIT_REVIEWABLE_STATUSES,
  VISIT_VIEWS,
  type ApprovalEntry,
  type VisitCounts,
  type ServiceUnit,
  type UnitsPeriod,
  type VisitDetail,
  type VisitNoteLink,
  type VisitList,
  type VisitRange,
  type VisitWeek,
  type VisitMap,
  type VisitPinState,
  type VisitOptions,
  type VisitSummary,
  type VisitView,
  type VisitLocation,
  type ServiceLogLocation,
  type Weekday,
  type SeriesEvery,
} from "@tendline/contracts";
import { audit } from "./audit.ts";
import { type Env, fail, UUID, zoneOf } from "./http.ts";
import { Invalid, NeedsOk, parseMissed, parseVisit, type VisitChanges } from "./parse.ts";
import { addDays, agencyZone, at, dayStart, local, minutesApart, split, viewerToday } from "./time.ts";
import { metersBetween, unitsFor, usageResult } from "@tendline/domain";
import { monthName, monthWith } from "./usage.ts";
import { openIn, unitsLeftIn, unitsPeriodOf, unitsUsedIn } from "./units.ts";
import { tripOf } from "./trips.ts";
import { credentialWarning } from "./staff.ts";
import { clashFor } from "./facility-sessions.ts";
import { expensesOf } from "./expenses.ts";
import { costsLockOf } from "./visit-costs.ts";
import { agencyRules, holidayRule } from "./holidays.ts";
import { recordedBehaviors } from "./behavior.ts";
import { availabilityWarnings, facilityWarning } from "./availability.ts";
import { hoursOf } from "./facilities.ts";
import { timeOffWarning, whoIsOff } from "./time-off.ts";
import { groupOf } from "./visit-groups.ts";
import { detailColumns, isOver, placeColumns, refuseDouble, typedColumns } from "./typed-visits.ts";
import { logFormOf, logForms } from "./service-log-templates.ts";
import { personAsked } from "./service-log-parts.ts";

/** A visit that has not been checked into this long after its start needs a look. */
export const LATE_AFTER = sql`interval '15 minutes'`;


/** VISIT-31, D-178: this visit takes its month over the units approved for it. Null when it does not. */
async function monthWarning(tx: Tx, auth: typeof authorizations.$inferSelect, unit: ServiceUnit, month: string, needs: number, self?: string): Promise<string | null> {
  const { authorized, scheduled } = await monthWith(tx, { ...auth, unitsAuthorized: auth.unitsApproved }, unit, month, self);
  const total = Math.round((scheduled + needs) * 100) / 100;
  if (usageResult({ authorized, scheduled: total }, unit).result !== "over") return null;
  const said = authorized === 1 ? `1 ${UNIT_WORD[unit].slice(0, -1)} is` : `${authorized} ${UNIT_WORD[unit]} are`;
  return `${said} approved for ${monthName(month)}. ${total} would be scheduled with this visit.`;
}

export const UNIT_WORD = { "15min": "units", hour: "hours", day: "days", visit: "visits" } as const;

const shortDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

export function rowsQuery(tx: Tx, where: SQL | undefined) {
  return tx
    .select({
      v: visits,
      client: { id: clients.id, firstName: clients.firstName, lastName: clients.lastName, uci: clients.uci },
      staffName: staff.name,
      staffRegion: staff.region,
      staffPhone: staff.phone,
      approverId: sql<string | null>`(select a.decided_by from app.approvals a where a.visit_id = ${visits.id} and a.decision = 'approved' order by a.decided_at desc limit 1)`,
      approverName: sql<string | null>`(select s.name from app.approvals a join app.staff s on s.id = a.decided_by where a.visit_id = ${visits.id} and a.decision = 'approved' order by a.decided_at desc limit 1)`,
      serviceLogFacility: sql<string | null>`(select f.name from app.facilities f where f.id = coalesce(${visits.serviceLogFacilityId}, ${visits.facilityId}))`,
      serviceName: vendorServices.name,
      unit: vendorServices.unit,
      serviceKind: vendorServices.kind,
      start: local(visits.scheduledStart),
      end: local(visits.scheduledEnd),
      checkIn: local(sql`${visits.checkInAt}`),
      checkOut: local(sql`${visits.checkOutAt}`),
      minutes: minutesApart(visits.checkInAt, visits.checkOutAt),
      scheduledMinutes: minutesApart(visits.scheduledStart, visits.scheduledEnd),
      late: sql<boolean>`${visits.status} = 'scheduled' and ${visits.scheduledStart} < now() - ${LATE_AFTER}`,
    })
    .from(visits)
    .innerJoin(clients, eq(clients.id, visits.clientId))
    .innerJoin(staff, eq(staff.id, visits.staffId))
    .innerJoin(authorizations, eq(authorizations.id, visits.authorizationId))
    .innerJoin(vendorServices, eq(vendorServices.id, authorizations.vendorServiceId))
    .where(where)
    .orderBy(asc(visits.scheduledStart), asc(staff.name));
}
export type Row = Awaited<ReturnType<typeof rowsQuery>>[number];

/** D-139: a visit has a service log from check-out on, wherever that log stands. */
export const HAS_SERVICE_LOG = or(inArray(visits.status, ["submitted", "sent_back", "approved", "billed", "locked"]), and(eq(visits.status, "in_progress"), isNotNull(visits.checkOutAt)))!;

/** The page of a list a request asks for (D-155). size null: every row. */
export interface PageAsked {
  page: number;
  size: number | null;
}
/** ?page= and ?size=. */
export const pageOf = (page: string | undefined, size: string | undefined): PageAsked => ({ page: pageAsked(page), size: size ? listSize(size) : null });

/** The orders both apps' service logs share (D-155). Names sort as they are shown, the first name first. */
export const LOG_ORDER = {
  client: [sql`lower(${clients.firstName})`, sql`lower(${clients.lastName})`],
  visit: [sql`${visits.scheduledStart}`],
  service: [sql`lower(${vendorServices.name})`],
  staff: [sql`lower(${staff.name})`],
} satisfies Record<string, SQL[]>;
export const inOrder = (by: SQL[], down: boolean): SQL[] => by.map((x) => (down ? desc(x) : asc(x)));

/** The visits that fit, sorted, a page at a time. Equal ones run newest first, or oldest first. A page past the last one gives the last. */
export async function serviceLogPage(tx: Tx, fits: SQL | undefined, asked: PageAsked, order: SQL[], oldestFirst = false): Promise<{ rows: Row[]; page: number; total: number }> {
  const [n] = await tx
    .select({ total: sql<number>`count(*)::int` })
    .from(visits)
    .innerJoin(clients, eq(clients.id, visits.clientId))
    .innerJoin(staff, eq(staff.id, visits.staffId))
    .where(fits);
  const total = n!.total;
  const size = asked.size ?? Math.max(1, total);
  const page = Math.min(asked.page, Math.max(1, Math.ceil(total / size)));
  const ids = (
    await tx
      .select({ id: visits.id })
      .from(visits)
      .innerJoin(clients, eq(clients.id, visits.clientId))
      .innerJoin(staff, eq(staff.id, visits.staffId))
      .innerJoin(authorizations, eq(authorizations.id, visits.authorizationId))
      .innerJoin(vendorServices, eq(vendorServices.id, authorizations.vendorServiceId))
      .where(fits)
      .orderBy(...order, oldestFirst ? asc(visits.scheduledStart) : desc(visits.scheduledStart), asc(visits.id))
      .limit(size)
      .offset((page - 1) * size)
  ).map((x) => x.id);
  const found = new Map((ids.length ? await rowsQuery(tx, inArray(visits.id, ids)) : []).map((r) => [r.v.id, r]));
  return { rows: ids.flatMap((id) => found.get(id) ?? []), page, total };
}

/** ?page=, from 1. */
export const pageAsked = (v: string | undefined): number => Math.max(1, Number.parseInt(v ?? "1", 10) || 1);

/**
 * VISIT-26: where the service took place. Until the log is submitted, a visit
 * booked at a facility starts with that facility, so nobody chooses it twice.
 */
export function serviceLogLocation(r: Pick<Row, "v" | "serviceLogFacility">): ServiceLogLocation | null {
  const facility = (id: string): ServiceLogLocation => ({ place: "facility", facility: { id, name: r.serviceLogFacility ?? "" }, detail: null });
  if (r.v.serviceLogFacilityId) return facility(r.v.serviceLogFacilityId);
  if (r.v.serviceLogPlace) return { place: r.v.serviceLogPlace, facility: null, detail: r.v.serviceLogPlaceDetail };
  const open = r.v.status === "scheduled" || (VISIT_OPEN_STATUSES as readonly string[]).includes(r.v.status);
  return open && r.v.facilityId ? facility(r.v.facilityId) : null;
}

/** D-169: an approved visit on an invoice is billed. The stored status stays approved; the invoice line is what says so. */
const statusOf = (v: Row["v"]) => (v.status === "approved" && v.invoiceLineId ? "billed" : v.status);

export function summaryOut(r: Row): VisitSummary {
  return {
    id: r.v.id,
    status: statusOf(r.v),
    client: r.client,
    staff: { id: r.v.staffId, name: r.staffName, region: r.staffRegion, phone: r.staffPhone },
    approvedBy: r.approverId && r.approverName ? { id: r.approverId, name: r.approverName } : null,
    service: { name: r.serviceName, unit: r.unit, kind: r.serviceKind },
    location: r.v.locationType,
    serviceLogLocation: serviceLogLocation(r),
    scheduledStart: split(r.start)!,
    scheduledEnd: split(r.end)!,
    checkIn: split(r.checkIn),
    checkOut: split(r.checkOut),
    minutes: r.checkIn && r.checkOut ? Math.max(0, r.minutes ?? 0) : null,
    scheduledMinutes: Math.max(0, r.scheduledMinutes ?? 0),
    verification: r.v.verification,
    flags: r.v.flags,
    units: r.v.units,
    late: r.late,
    missed: r.v.missedReason ? { reason: r.v.missedReason, note: r.v.missedNote } : null,
    servicesPerformed: r.v.servicesPerformed,
  };
}


/** One spreadsheet cell. A cell a spreadsheet would read as a formula is kept as text. */
export const cell = (v: string | number | null) => {
  const t = v === null ? "" : String(v);
  const safe = /^[=+\-@\t\r]/.test(t) ? `'${t}` : t;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

/** zone: the clock the dates and times are on, named in the headings so a reader in another zone is not misled. */
export function visitsCsv(items: VisitSummary[], zone: string): string {
  const head = [`Date (${zone})`, `Start (${zone})`, `End (${zone})`, "Consultant", "Client last name", "Client first name", "UCI", "Service", "Status", `Checked in (${zone})`, `Checked out (${zone})`, "Minutes", "Units", "Verification"];
  const lines = items.map((v) =>
    [
      v.scheduledStart.day,
      v.scheduledStart.time,
      v.scheduledEnd.time,
      v.staff.name,
      v.client.lastName,
      v.client.firstName,
      v.client.uci,
      v.service.name,
      v.status,
      v.checkIn?.time ?? null,
      v.checkOut?.time ?? null,
      v.minutes,
      v.units,
      v.verification,
    ]
      .map(cell)
      .join(","),
  );
  // Excel reads a UTF-8 CSV correctly only with the byte order mark.
  return `\uFEFF${[head.join(","), ...lines].join("\r\n")}\r\n`;
}

/** The colour of a visit's pin on the map: what the office most needs to see first. */
function pinState(status: VisitSummary["status"], verification: VisitSummary["verification"]): VisitPinState {
  if (status === "in_progress") return "in_progress";
  if (verification === "flagged") return "review";
  if (verification === "verified") return "verified";
  return "other";
}

/** Which tabs of the visits page a visit appears under. */
/** The individual a list is narrowed to, for the audit log. */
const askedClient = (id: string | undefined) => (id && UUID.test(id) ? id : null);

function inView(r: Row, view: VisitView): boolean {
  const s = r.v.status;
  switch (view) {
    case "all":
      return true;
    case "attention":
      return r.late || (r.v.verification === "flagged" && (VISIT_REVIEWABLE_STATUSES as readonly string[]).includes(s));
    case "upcoming":
      return s === "scheduled" && !r.late;
    case "done":
      return (VISIT_DONE_STATUSES as readonly string[]).includes(s);
    case "cancelled":
      return s === "cancelled";
  }
}

/** Every approval decision on a visit, oldest first (APPR-03). */
export async function historyOf(tx: Tx, visitId: string): Promise<ApprovalEntry[]> {
  const rows = await tx
    .select({ a: approvals, at: local(approvals.decidedAt), name: staff.name })
    .from(approvals)
    .leftJoin(staff, eq(staff.id, approvals.decidedBy))
    .where(eq(approvals.visitId, visitId))
    .orderBy(asc(approvals.decidedAt));
  return rows.map(entryOut);
}

export function entryOut(r: { a: typeof approvals.$inferSelect; at: string | null; name: string | null }): ApprovalEntry {
  return {
    decision: r.a.decision,
    comment: r.a.comment,
    by: r.a.decidedBy && r.name ? { id: r.a.decidedBy, name: r.name } : null,
    at: split(r.at)!,
  };
}

/** VISIT-10: a visit at a facility names an active one; a visit anywhere else names none. */
export async function placeOf(tx: Tx, location: VisitLocation, facilityId: string | null | undefined): Promise<string | null> {
  if (location !== "facility") return null;
  if (!facilityId) throw new Invalid("Choose the facility the visit is at");
  const [f] = await tx.select({ active: facilities.active }).from(facilities).where(eq(facilities.id, facilityId));
  if (!f?.active) throw new Invalid("Choose one of the agency's active facilities");
  return facilityId;
}

async function momentOf(tx: Tx, id: string) {
  const [x] = await tx.select({ at: local(sql`${visits.submittedAt}`) }).from(visits).where(eq(visits.id, id));
  return split(x?.at ?? null);
}

/** The newest version of the visit's note, for the link on the visit. */
async function noteLinkOf(tx: Tx, id: string): Promise<VisitNoteLink | null> {
  const [n] = await tx
    .select({
      id: individualNotes.id,
      submitted: sql<boolean>`(${individualNotes.submittedAt} is not null)`,
      at: local(sql`coalesce(${individualNotes.submittedAt}, ${individualNotes.updatedAt})`),
      staffId: staff.id,
      name: staff.name,
    })
    .from(individualNotes)
    .innerJoin(staff, eq(staff.id, sql`coalesce(${individualNotes.submittedBy}, ${individualNotes.createdBy})`))
    .where(eq(individualNotes.visitId, id))
    .orderBy(desc(individualNotes.version))
    .limit(1);
  return n ? { id: n.id, state: n.submitted ? "submitted" : "draft", at: split(n.at)!, by: { id: n.staffId, name: n.name } } : null;
}

async function billedMonthOf(tx: Tx, line: string): Promise<string | null> {
  const [x] = await tx.select({ month: invoices.month }).from(invoiceLines).innerJoin(invoices, eq(invoices.id, invoiceLines.invoiceId)).where(eq(invoiceLines.id, line));
  return x ? x.month.slice(0, 7) : null;
}

export async function visitDetail(tx: Tx, id: string): Promise<VisitDetail | null> {
  const [row] = await rowsQuery(tx, eq(visits.id, id));
  if (!row) return null;
  const [auth] = await tx.select().from(authorizations).where(eq(authorizations.id, row.v.authorizationId));
  // D-177: by the month, the visit's own month.
  const [units] = await tx.execute<{ used: number; period: UnitsPeriod }>(
    sql`select ${unitsUsedIn(row.v.authorizationId, sql`to_char(${row.v.scheduledStart.toISOString()}::timestamptz, 'YYYY-MM')`)} as used, ${unitsPeriodOf(auth!.vendorServiceId)} as period`,
  );
  const [card] = row.v.checkInCardId
    ? await tx.select({ shortCode: cards.shortCode }).from(cards).where(eq(cards.id, row.v.checkInCardId))
    : [];
  const [place] = row.v.facilityId
    ? await tx
        .select({ id: facilities.id, name: facilities.name, lat: sql<number | null>`${facilities.addressLat}::float8`, lng: sql<number | null>`${facilities.addressLng}::float8` })
        .from(facilities)
        .where(eq(facilities.id, row.v.facilityId))
    : [];
  // VISIT-02: the same places the location check measured from: the facility, or the client's address.
  // VISIT-03: a visit also passes near a place saved for the client (check-in.ts), so it is measured from the nearest.
  const [home] = place ? [] : await tx.select({ lat: sql<number | null>`${clients.addressLat}::float8`, lng: sql<number | null>`${clients.addressLng}::float8` }).from(clients).where(eq(clients.id, row.v.clientId));
  const saved = !place
    ? await tx.select({ lat: sql<number | null>`${clientPlaces.lat}::float8`, lng: sql<number | null>`${clientPlaces.lng}::float8` }).from(clientPlaces).where(eq(clientPlaces.clientId, row.v.clientId))
    : [];
  const points = [place ?? home, ...saved].filter((p): p is { lat: number; lng: number } => !!p && p.lat !== null && p.lng !== null);
  const from = (lat: number | null, lng: number | null) =>
    points.length && lat !== null && lng !== null ? Math.min(...points.map((p) => metersBetween({ lat, lng }, p))) : null;
  return {
    ...summaryOut(row),
    serviceLogDetails: { servicesPerformed: row.v.servicesPerformed, additionalDetails: row.v.additionalDetails, answers: row.v.serviceLogAnswers },
    serviceLogForm: await logFormOf(tx, row),
    submittedAt: await momentOf(tx, id),
    note: await noteLinkOf(tx, id),
    billedMonth: row.v.invoiceLineId ? await billedMonthOf(tx, row.v.invoiceLineId) : null,
    facility: place ? { id: place.id, name: place.name, mapped: place.lat !== null } : null,
    authorization: {
      id: auth!.id,
      number: auth!.number,
      startDate: auth!.startDate,
      endDate: auth!.endDate,
      unitsAuthorized: auth!.unitsAuthorized,
      unitsApproved: auth!.unitsApproved,
      unitsUsed: Number(units!.used),
      unitsPeriod: units!.period,
      status: auth!.status,
    },
    trip: await tripOf(tx, { kind: "visit", id }),
    expenses: await expensesOf(tx, id),
    costsLock: costsLockOf(row.v),
    milesPaid: (await agencyRules(tx)).payMiles,
    checkInMethod: row.v.checkInMethod,
    manualReasonCode: row.v.manualReasonCode,
    manualReason: row.v.manualReason,
    checkInCard: card?.shortCode ?? null,
    checkInAccuracyMeters: row.v.checkInAccuracyM,
    checkOutAccuracyMeters: row.v.checkOutAccuracyM,
    checkInMeters: from(row.v.checkInLat, row.v.checkInLng),
    checkOutMeters: from(row.v.checkOutLat, row.v.checkOutLng),
    offline: row.v.offline,
    cancelReason: row.v.cancelReason,
    explanation: row.v.explanation,
    history: await historyOf(tx, id),
    behaviors: await recordedBehaviors(tx, id, row.v.clientId),
    series: row.v.seriesId ? await seriesOf(tx, row.v.seriesId, id) : null,
    group: row.v.groupId ? await groupOf(tx, row.v.groupId) : null,
  };
}

/** SCHED-01: the series' visits still to happen after this one, oldest first. */
export async function laterInSeries(tx: Tx, seriesId: string, fromVisit: string) {
  return tx
    .select({ id: visits.id, staffId: visits.staffId, day: sql<string>`to_char(${visits.scheduledStart} at time zone app.viewer_zone(), 'YYYY-MM-DD')` })
    .from(visits)
    .where(
      and(
        eq(visits.seriesId, seriesId),
        eq(visits.status, "scheduled"),
        sql`${visits.scheduledStart} > (select v.scheduled_start from app.visits v where v.id = ${fromVisit})`,
      ),
    )
    .orderBy(asc(visits.scheduledStart));
}

/** SCHED-01: the rule a visit's series follows, and how many of its visits are still to happen from this one on. */
async function seriesOf(tx: Tx, seriesId: string, visitId: string): Promise<VisitDetail["series"]> {
  const [s] = await tx.select().from(visitSeries).where(eq(visitSeries.id, seriesId));
  if (!s) return null;
  const later = await laterInSeries(tx, seriesId, visitId);
  return {
    id: s.id,
    weekdays: s.weekdays as Weekday[],
    every: s.everyWeeks as SeriesEvery,
    firstDay: s.firstDay,
    untilDay: s.untilDay,
    count: s.visitCount,
    later: later.length,
  };
}

/** VISIT-01: ?region= keeps visits by staff who work in that region. */
export function regionFilter(tx: Tx, region: string | undefined) {
  return region ? inArray(visits.staffId, tx.select({ id: staff.id }).from(staff).where(eq(staff.region, region))) : undefined;
}

/** VISIT-01: the regions staff work in, for the Region filter. */
export async function regionsOf(tx: Tx): Promise<string[]> {
  const rows = await tx.selectDistinct({ region: staff.region }).from(staff).where(sql`${staff.region} is not null`).orderBy(asc(staff.region));
  return rows.map((x) => x.region!);
}

/** SCHED-06 (D-126): the signed-in person's staff ID when they may book only their own visits, else null. */
export const ownOnly = (c: Context<Env>): string | null => (c.var.userId && booksOnlyOwn(c.var.roles) ? c.var.userId : null);

/** SCHED-06: a consultant books and changes visits for themselves only. The office gives a visit to someone else. */
export function mustBeOwn(c: Context<Env>, staffId: string) {
  const own = ownOnly(c);
  if (own && staffId !== own) throw new Invalid("You can book only your own visits. Ask the office to book someone else");
}

/**
 * Every rule a booking must meet. Throws Invalid with words the office can act on.
 * AUTH-05: a visit outside the authorization's dates, or past its units left,
 * and STAFF-04: a consultant missing a required credential on that day,
 * throw NeedsOk until the person acknowledges it.
 */
export async function checkBooking(
  tx: Tx,
  v: Required<Pick<VisitChanges, "clientId" | "authorizationId" | "staffId" | "day" | "start" | "end">> & { acknowledge?: boolean; facilityId?: string | null; different?: boolean | undefined },
  self?: string,
) {
  const [when] = await tx.execute<{ today: string; service: string }>(
    sql`select ${viewerToday} as today, (${at(v.day, v.start)})::date::text as service`,
  );
  if (v.day < when!.today) throw new Invalid("Choose today or a later date");
  const [client] = await tx.select({ status: clients.status }).from(clients).where(eq(clients.id, v.clientId));
  if (!client) throw new Invalid("Choose the individual");
  if (client.status !== "active") throw new Invalid("Visits can be booked only for active individuals");
  const [auth] = await tx
    .select()
    .from(authorizations)
    .where(and(eq(authorizations.id, v.authorizationId), eq(authorizations.clientId, v.clientId)));
  if (!auth) throw new Invalid("Choose one of this individual's authorizations");
  if (auth.status === "ended") throw new Invalid("That authorization has ended. Choose an open one, or add the new authorization first");
  // The service date is the agency's day the visit starts on (D-26): the day it is billed for.
  const outside = when!.service < auth.startDate || when!.service > auth.endDate;
  const [unit] = await tx.select({ unit: vendorServices.unit }).from(vendorServices).where(eq(vendorServices.id, auth.vendorServiceId));
  const [length] = await tx.execute<{ minutes: number }>(sql`select ${minutesApart(at(v.day, v.start), at(v.day, v.end))} as minutes`);
  // D-177: units written by the month are counted in the visit's own month, and the month's question below asks it.
  const { open, held, period } = await openIn(tx, auth, unit!.unit, when!.service.slice(0, 7), self);
  const needs = unitsFor(length!.minutes, unit!.unit);
  const warnings = [
    outside ? `Authorization ${auth.number} covers ${shortDate(auth.startDate)} to ${shortDate(auth.endDate)}, and this visit is outside it, so it can't be billed on it.` : null,
    period === "total" && needs > open - held
      ? held > 0
        ? `This visit needs ${needs} ${UNIT_WORD[unit!.unit]}. Authorization ${auth.number} has ${Math.max(0, open)} left, but visits already booked hold ${Math.min(held, Math.max(0, open))} of them.`
        : `This visit needs ${needs} ${UNIT_WORD[unit!.unit]}, but authorization ${auth.number} has only ${Math.max(0, open)} left.`
      : null,
  ];
  const [person] = await tx.select().from(staff).where(eq(staff.id, v.staffId));
  if (!person || !person.active) throw new Invalid("Choose an active staff member");
  if (!person.roles.some((role) => (BOOKABLE_ROLES as readonly string[]).includes(role))) {
    throw new Invalid(`${person.name} is not a consultant or BCBA, so cannot be booked for visits`);
  }
  if (!v.different) await refuseDouble(tx, v.clientId, at(v.day, v.start), at(v.day, v.end), self);
  const clash = await clashFor(tx, v.staffId, at(v.day, v.start), at(v.day, v.end), { visit: self, notClient: v.different ? v.clientId : undefined });
  if (clash) throw new Invalid(`${person.name} already has ${clash} that day`);
  // STAFF-04: a lapsed credential on the visit's day is a warning too.
  warnings.push(await credentialWarning(tx, v.staffId, when!.service));
  // PLAT-07: a holiday allows crisis visits only, or nothing.
  warnings.push(await holidayRule(tx, when!.service, v.authorizationId));
  // SCHED-03, SCHED-04: outside the person's hours or the client's times asks first.
  warnings.push(...(await availabilityWarnings(tx, v.staffId, v.clientId, at(v.day, v.start), at(v.day, v.end))));
  // PTO-03: the person's approved time off asks first.
  warnings.push(await timeOffWarning(tx, v.staffId, at(v.day, v.start), at(v.day, v.end)));
  // D-127: a facility that is closed then asks first.
  warnings.push(await facilityWarning(tx, v.facilityId, at(v.day, v.start), at(v.day, v.end)));
  // VISIT-31: more than the month's share of the authorization asks first.
  if (!outside) warnings.push(await monthWarning(tx, auth, unit!.unit, when!.service.slice(0, 7), needs, self));
  const said = warnings.filter(Boolean);
  if (!v.acknowledge && said.length > 0) throw new NeedsOk(said.join(" "));
}

export function visitRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);

  // ?day=YYYY-MM-DD (a day on the reader's clock; default their today)  ?view=all|attention|upcoming|done|cancelled  ?staff=<id>
  r.get("/visits", async (c) => {
    const dayParam = c.req.query("day") ?? "";
    const view = VISIT_VIEWS.find((x) => x === c.req.query("view")) ?? "all";
    const staffId = c.req.query("staff");
    const region = c.req.query("region")?.slice(0, 80) || undefined;
    const clientId = c.req.query("client");
    const body = await inTenant(c, async (tx): Promise<VisitList> => {
      const [today] = await tx.execute<{ d: string }>(sql`select ${viewerToday} as d`);
      const day = /^\d{4}-\d{2}-\d{2}$/.test(dayParam) && !Number.isNaN(Date.parse(dayParam)) ? dayParam : today!.d;
      const rows = await rowsQuery(
        tx,
        and(
          sql`${visits.scheduledStart} >= ${dayStart(day)}`,
          sql`${visits.scheduledStart} < ${dayStart(day, 1)}`,
          staffId && UUID.test(staffId) ? eq(visits.staffId, staffId) : undefined,
          clientId && UUID.test(clientId) ? eq(visits.clientId, clientId) : undefined,
          regionFilter(tx, region),
        ),
      );
      const count = (v: VisitView) => rows.filter((x) => inView(x, v)).length;
      const counts: VisitCounts = { all: count("all"), attention: count("attention"), upcoming: count("upcoming"), done: count("done"), cancelled: count("cancelled") };
      const items = rows.filter((x) => inView(x, view)).map(summaryOut);
      await tx.insert(auditEvents).values(audit(c, "view", "visit", null, askedClient(clientId), { list: day, view, count: items.length }));
      return { day, regions: await regionsOf(tx), today: today!.d, items, counts, client: await personAsked(tx, clientId) };
    });
    return c.json(body);
  });

  /**
   * ?from&to (days on the reader's clock; default the month so far), ?view, ?staff, ?region, ?client. Refuses a period longer than a quarter,
   * except for one client: their whole history is a few hundred visits, and without ?from it starts at their first visit.
   */
  async function rangeRows(c: Context<Env>, tx: Tx) {
    const isDay = (v: string | undefined) => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
    const clientId = UUID.test(c.req.query("client") ?? "") ? c.req.query("client") : undefined;
    const [d] = await tx.execute<{ today: string; first: string }>(
      clientId
        ? sql`select ${viewerToday} as today, coalesce(min((v.scheduled_start at time zone app.viewer_zone())::date), app.viewer_today())::text as first from app.visits v where v.client_id = ${clientId}`
        : sql`select ${viewerToday} as today, date_trunc('month', app.viewer_today())::date::text as first`,
    );
    const fromQ = c.req.query("from");
    const toQ = c.req.query("to");
    const from = isDay(fromQ) ? fromQ! : d!.first;
    const to = isDay(toQ) ? toQ! : from > d!.today ? from : d!.today;
    if (to < from) throw new Invalid("The end date is before the start date");
    const days = (Date.parse(to) - Date.parse(from)) / 86_400_000 + 1;
    if (days > VISIT_RANGE_MAX_DAYS && !clientId) throw new Invalid(`Choose ${VISIT_RANGE_MAX_DAYS} days or fewer`);
    const view = VISIT_VIEWS.find((x) => x === c.req.query("view")) ?? "all";
    const staffId = c.req.query("staff");
    const region = c.req.query("region")?.slice(0, 80) || undefined;
    const rows = await rowsQuery(
      tx,
      and(
        sql`${visits.scheduledStart} >= ${dayStart(from)}`,
        sql`${visits.scheduledStart} < ${dayStart(to, 1)}`,
        staffId && UUID.test(staffId) ? eq(visits.staffId, staffId) : undefined,
        clientId ? eq(visits.clientId, clientId) : undefined,
        regionFilter(tx, region),
      ),
    );
    return { from, to, today: d!.today, view, rows, clientId: clientId ?? null };
  }

  r.get("/visits/range", async (c) => {
    const body = await inTenant(c, async (tx): Promise<VisitRange> => {
      const { from, to, today, view, rows, clientId } = await rangeRows(c, tx);
      const count = (v: VisitView) => rows.filter((x) => inView(x, v)).length;
      const counts: VisitCounts = { all: count("all"), attention: count("attention"), upcoming: count("upcoming"), done: count("done"), cancelled: count("cancelled") };
      const shown = rows.filter((x) => inView(x, view)).map(summaryOut);
      const minutes = shown.reduce((m, v) => m + (v.minutes ?? 0), 0);
      const units = shown.reduce((u, v) => u + (v.units ?? 0), 0);
      const sorted = sortRows(shown, listSort(c.req.query("sort"), VISIT_SORTS, VISIT_SORT_START), {
        visit: (v) => `${v.scheduledStart.day}T${v.scheduledStart.time}`,
        client: (v) => `${v.client.firstName} ${v.client.lastName}`,
        service: (v) => v.service.name,
        staff: (v) => v.staff.name,
        // The ones to act on first, then in the order a visit goes through.
        state: (v) => (v.late ? -1 : VISIT_STATUSES.indexOf(v.status)),
      });
      const size = listSize(c.req.query("size"));
      const { items, page } = pageRows(sorted, c.req.query("page"), size);
      const pages = Math.max(1, Math.ceil(shown.length / size));
      await tx.insert(auditEvents).values(audit(c, "view", "visit", null, clientId, { list: `range:${from}..${to}`, view, count: items.length }));
      return { from, to, regions: await regionsOf(tx), today, items, total: shown.length, page, pages, counts, totals: { minutes, units } };
    });
    return c.json(body);
  });

  // The same visits as a spreadsheet (CSV), for payroll checks. An export of client names: audited as one.
  r.get("/visits/export", async (c) => {
    const out = await inTenant(c, async (tx) => {
      const { from, to, view, rows, clientId } = await rangeRows(c, tx);
      const shown = rows.filter((x) => inView(x, view)).map(summaryOut);
      await tx.insert(auditEvents).values(audit(c, "export", "visit", null, clientId, { list: `range:${from}..${to}`, view, count: shown.length, format: "csv" }));
      const [z] = await tx.execute<{ zone: string }>(sql`select app.viewer_zone() as zone`);
      return { from, to, csv: visitsCsv(shown, z!.zone) };
    });
    return new Response(out.csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        // Dates only in the name: never a client.
        "Content-Disposition": `attachment; filename="visits-${out.from}-to-${out.to}.csv"`,
        "Cache-Control": "private, no-store",
      },
    });
  });

  // ?week=<any date in the week>: Monday to Sunday, this week when missing. Cancelled visits are included; the board shows them struck out.
  r.get("/visits/week", async (c) => {
    const param = c.req.query("week") ?? "";
    const region = c.req.query("region")?.slice(0, 80) || undefined;
    const staffId = c.req.query("staff");
    const clientId = c.req.query("client");
    const valid = /^\d{4}-\d{2}-\d{2}$/.test(param) && !Number.isNaN(Date.parse(param));
    const body = await inTenant(c, async (tx): Promise<VisitWeek> => {
      const [d] = await tx.execute<{ today: string; week: string }>(
        sql`select ${viewerToday} as today, date_trunc('week', coalesce(${valid ? param : null}::date, app.viewer_today()))::date::text as week`,
      );
      const week = d!.week;
      const rows = await rowsQuery(
        tx,
        and(sql`${visits.scheduledStart} >= ${dayStart(week)}`, sql`${visits.scheduledStart} < ${dayStart(week, 7)}`, staffId && UUID.test(staffId) ? eq(visits.staffId, staffId) : undefined, clientId && UUID.test(clientId) ? eq(visits.clientId, clientId) : undefined, regionFilter(tx, region)),
      );
      const count = (v: VisitView) => rows.filter((x) => inView(x, v)).length;
      const counts: VisitCounts = { all: count("all"), attention: count("attention"), upcoming: count("upcoming"), done: count("done"), cancelled: count("cancelled") };
      const items = rows.map(summaryOut);
      await tx.insert(auditEvents).values(audit(c, "view", "visit", null, askedClient(clientId), { list: `week:${week}`, count: items.length }));
      const closed = await tx.select({ day: holidays.day, name: holidays.name }).from(holidays).where(and(gte(holidays.day, week), lte(holidays.day, addDays(week, 6)))).orderBy(asc(holidays.day));
      return { week, regions: await regionsOf(tx), today: d!.today, items, counts, holidays: closed, off: await whoIsOff(tx, week, addDays(week, 6)), client: await personAsked(tx, clientId) };
    });
    return c.json(body);
  });

  // VISIT-01, D-47: ?day ?staff ?region. One day's check-in points for the map. Initials only, never a name.
  r.get("/visits/map", async (c) => {
    const dayParam = c.req.query("day") ?? "";
    const staffId = c.req.query("staff");
    const region = c.req.query("region")?.slice(0, 80);
    const clientId = c.req.query("client");
    const body = await inTenant(c, async (tx): Promise<VisitMap> => {
      const [today] = await tx.execute<{ d: string }>(sql`select ${viewerToday} as d`);
      const day = /^\d{4}-\d{2}-\d{2}$/.test(dayParam) && !Number.isNaN(Date.parse(dayParam)) ? dayParam : today!.d;
      const [rows, regions] = await Promise.all([
        tx
          .select({
            id: visits.id,
            status: visits.status,
            verification: visits.verification,
            location: visits.locationType,
            lat: visits.checkInLat,
            lng: visits.checkInLng,
            checkIn: local(sql`${visits.checkInAt}`),
            first: clients.firstName,
            last: clients.lastName,
            staffId: visits.staffId,
            staffName: staff.name,
            city: clients.city,
          })
          .from(visits)
          .innerJoin(clients, eq(clients.id, visits.clientId))
          .innerJoin(staff, eq(staff.id, visits.staffId))
          .where(
            and(
              sql`${visits.scheduledStart} >= ${dayStart(day)}`,
              sql`${visits.scheduledStart} < ${dayStart(day, 1)}`,
              ne(visits.status, "cancelled"),
              staffId && UUID.test(staffId) ? eq(visits.staffId, staffId) : undefined,
              clientId && UUID.test(clientId) ? eq(visits.clientId, clientId) : undefined,
              region ? eq(staff.region, region) : undefined,
            ),
          )
          .orderBy(asc(visits.checkInAt), asc(staff.name)),
        tx.selectDistinct({ region: staff.region }).from(staff).where(sql`${staff.region} is not null`).orderBy(asc(staff.region)),
      ]);
      const placed = rows.filter((x) => x.lat !== null && x.lng !== null && x.checkIn);
      const pins = placed.map((x) => ({
        id: x.id,
        initials: `${x.first.slice(0, 1)}.${x.last.slice(0, 1)}.`.toUpperCase(),
        staff: { id: x.staffId, name: x.staffName },
        city: x.city,
        checkIn: x.checkIn!.slice(11, 16),
        location: x.location,
        state: pinState(x.status, x.verification),
        lat: x.lat!,
        lng: x.lng!,
      }));
      await tx.insert(auditEvents).values(audit(c, "view", "visit", null, askedClient(clientId), { list: `map:${day}`, count: pins.length }));
      return { day, today: today!.d, regions: regions.map((x) => x.region!), pins, waiting: rows.length - placed.length, client: await personAsked(tx, clientId) };
    });
    return c.json(body);
  });

  // Who and what a new visit can be booked for: active clients with an open authorization, and consultants and BCBAs.
  r.get("/visits/options", async (c) => {
    // SCHED-06: a consultant books only themselves, so the only person offered is them.
    const own = ownOnly(c);
    const body = await inTenant(c, async (tx): Promise<VisitOptions> => {
      const rows = await tx
        .select({
          client: {
            id: clients.id,
            firstName: clients.firstName,
            lastName: clients.lastName,
            uci: clients.uci,
            facilityId: clients.facilityId,
            homeOnFile: sql<boolean>`${clients.addressLine} is not null`,
          },
          auth: authorizations,
          left: unitsLeftIn(authorizations.id),
          unitsPeriod: unitsPeriodOf(authorizations.vendorServiceId),
          serviceName: vendorServices.name,
          unit: vendorServices.unit,
          kind: vendorServices.kind,
          regionalCenterId: vendorServices.regionalCenterId,
          facilityId: vendorServices.facilityId,
        })
        .from(authorizations)
        .innerJoin(clients, eq(clients.id, authorizations.clientId))
        .innerJoin(vendorServices, eq(vendorServices.id, authorizations.vendorServiceId))
        .where(and(eq(clients.status, "active"), ne(authorizations.status, "ended"), gte(authorizations.endDate, sql`current_date`)))
        .orderBy(asc(clients.lastName), asc(clients.firstName), asc(authorizations.endDate));
      const byClient = new Map<string, VisitOptions["clients"][number]>();
      for (const x of rows) {
        const entry = byClient.get(x.client.id) ?? { ...x.client, authorizations: [], times: [] };
        entry.authorizations.push({
          id: x.auth.id,
          number: x.auth.number,
          serviceId: x.auth.vendorServiceId,
          serviceName: x.serviceName,
          unit: x.unit,
          startDate: x.auth.startDate,
          endDate: x.auth.endDate,
          unitsLeft: Math.max(0, Number(x.left)),
          unitsPeriod: x.unitsPeriod,
          kind: x.kind,
          regionalCenterId: x.regionalCenterId,
          facilityId: x.facilityId,
        });
        byClient.set(x.client.id, entry);
      }
      const people = await tx
        .select({ id: staff.id, name: staff.name, title: staff.title })
        .from(staff)
        .where(and(eq(staff.active, true), arrayOverlaps(staff.roles, [...BOOKABLE_ROLES]), own ? eq(staff.id, own) : undefined))
        .orderBy(asc(staff.name));
      // SCHED-04: each client's times, so the booking shows them before it asks first.
      const ids = [...byClient.keys()];
      const times = ids.length
        ? await tx
            .select({ clientId: clientAvailability.clientId, kind: clientAvailability.kind, weekday: clientAvailability.weekday, starts: clientAvailability.starts, ends: clientAvailability.ends })
            .from(clientAvailability)
            .where(inArray(clientAvailability.clientId, ids))
            .orderBy(asc(clientAvailability.weekday), asc(clientAvailability.starts))
        : [];
      for (const t of times) {
        byClient.get(t.clientId)!.times.push({ kind: t.kind, weekday: t.weekday as Weekday, starts: t.starts.slice(0, 5), ends: t.ends.slice(0, 5) });
      }
      const places = await tx
        .select({ id: facilities.id, name: facilities.name, addressLine: facilities.addressLine, city: facilities.city, phone: facilities.phone })
        .from(facilities)
        .where(eq(facilities.active, true))
        .orderBy(asc(facilities.name));
      // D-127: the hours each is open, shown under the facility while booking.
      const open = await hoursOf(tx, places.map((p) => p.id));
      const [z] = await tx.execute<{ zone: string }>(sql`select ${agencyZone} as zone`);
      const reader = zoneOf(c);
      await tx.insert(auditEvents).values(audit(c, "view", "client", null, null, { list: "visit-booking", count: byClient.size }));
      return { clients: [...byClient.values()], staff: people, facilities: places.map((p) => ({ ...p, hours: open.get(p.id)! })), timesZone: reader && reader !== z!.zone ? z!.zone : null, logForms: await logForms(tx), milesPaid: (await agencyRules(tx)).payMiles };
    });
    return c.json(body);
  });

  r.get("/visits/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", "Not found");
    const body = await inTenant(c, async (tx) => {
      const v = await visitDetail(tx, id);
      if (v) await tx.insert(auditEvents).values(audit(c, "view", "visit", v.id, v.client.id));
      return v;
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", "Not found");
  });

  /** Where a visit is: the exact location when one is sent, else the booking's own. */
  async function whereColumns(tx: Tx, v: { place?: VisitChanges["place"] | undefined; location?: VisitLocation | undefined; facilityId?: string | null | undefined }) {
    if (v.place) return placeColumns(tx, v.place);
    return { locationType: v.location!, facilityId: await placeOf(tx, v.location!, v.facilityId), serviceLogPlace: null, serviceLogFacilityId: null, serviceLogPlaceDetail: null };
  }

  // VISIT-37 (D-170): one way to add a visit. One still to come, or happening now, is booked; one that is over is kept with its typed times (VISIT-30). Its service log comes with it, empty or not.
  r.post("/visits", async (c) => {
    const input = parseVisit(await c.req.json().catch(() => null), true) as Required<Pick<VisitChanges, "clientId" | "authorizationId" | "staffId" | "day" | "start" | "end">> & VisitChanges;
    mustBeOwn(c, input.staffId);
    const body = await inTenant(c, async (tx) => {
      const where = await whereColumns(tx, input);
      const over = await isOver(tx, input.day, input.end);
      if (!over) await checkBooking(tx, { ...input, facilityId: where.facilityId });
      const [made] = await tx
        .insert(visits)
        .values({
          clientId: input.clientId,
          authorizationId: input.authorizationId,
          staffId: input.staffId,
          scheduledStart: at(input.day, input.start),
          scheduledEnd: at(input.day, input.end),
          ...where,
          ...(input.details === undefined ? {} : await detailColumns(tx, input.authorizationId, input.details)),
          ...(over ? { ...(await typedColumns(tx, input)), status: "in_progress" as const } : {}),
          createdBy: c.var.userId,
          updatedBy: c.var.userId,
        })
        .returning({ id: visits.id });
      // Names of what was sent, never the words.
      await tx.insert(auditEvents).values(audit(c, "create", "visit", made!.id, input.clientId, { fields: Object.keys(input), ...(over ? { typedTimes: true } : {}) }));
      return visitDetail(tx, made!.id);
    });
    return c.json(body, 201);
  });

  // VISIT-01 (D-55): a visit that was due and did not happen, with the reason. Only one not started, once its start has passed.
  r.post("/visits/:id/missed", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", "Not found");
    const input = parseMissed(await c.req.json().catch(() => null));
    const body = await inTenant(c, async (tx) => {
      const [current] = await tx
        .select({ status: visits.status, clientId: visits.clientId, staffId: visits.staffId, started: sql<boolean>`${visits.scheduledStart} <= now()` })
        .from(visits)
        .where(eq(visits.id, id));
      // SCHED-06: a consultant marks only their own visits.
      if (!current || (ownOnly(c) && current.staffId !== ownOnly(c))) return null;
      if (current.status !== "scheduled") throw new Invalid("Only a visit that has not started can be marked missed");
      if (!current.started) throw new Invalid("A visit can be marked missed once its start time has passed. Cancel it instead");
      await tx
        .update(visits)
        .set({ status: "missed", missedReason: input.reason, missedNote: input.note, updatedAt: new Date(), updatedBy: c.var.userId })
        .where(eq(visits.id, id));
      await tx.insert(auditEvents).values(audit(c, "update", "visit", id, current.clientId, { status: "missed", reason: input.reason }));
      return visitDetail(tx, id);
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", "Not found");
  });

  // SCHED-01: scope "later" applies the cancel or the change to this visit and its series' later visits still to happen.
  r.patch("/visits/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", "Not found");
    const changes = parseVisit(await c.req.json().catch(() => null), false);
    const body = await inTenant(c, async (tx) => {
      const current = await visitDetail(tx, id);
      if (!current) return null;
      // SCHED-06: a consultant changes only their own visits, and keeps them.
      const own = ownOnly(c);
      if (own && current.staff.id !== own) return null;
      if (changes.staffId) mustBeOwn(c, changes.staffId);
      // Typed times are changed the same way they were given, until the log is submitted.
      const retyped = current.checkInMethod === "typed" && !changes.cancelReason && (VISIT_OPEN_STATUSES as readonly string[]).includes(current.status);
      if (current.status !== "scheduled" && !retyped) throw new Invalid("Only a visit that has not started can be moved or cancelled");
      if (changes.scope === "later" && !current.series) throw new Invalid("This visit does not repeat. Change it on its own");
      const targets = [
        { id, day: current.scheduledStart.day },
        ...(changes.scope === "later" && current.series ? (await laterInSeries(tx, current.series.id, id)).filter((v) => !own || v.staffId === own) : []),
      ];
      if (changes.cancelReason) {
        await tx
          .update(visits)
          .set({ status: "cancelled", cancelReason: changes.cancelReason, updatedAt: new Date(), updatedBy: c.var.userId })
          .where(and(inArray(visits.id, targets.map((t) => t.id)), eq(visits.status, "scheduled")));
        await tx.insert(auditEvents).values(targets.map((t) => audit(c, "update", "visit", t.id, current.client.id, { status: "cancelled", ...(targets.length > 1 ? { series: current.series!.id } : {}) })));
        return visitDetail(tx, id);
      }
      if (targets.length > 1 && changes.day && changes.day !== current.scheduledStart.day) {
        throw new Invalid("Move the day of one visit at a time. For this and later visits, change the time, the person or the location");
      }
      const clientId = changes.clientId ?? current.client.id;
      const authorizationId = changes.authorizationId ?? current.authorization.id;
      if (targets.length > 1 && (clientId !== current.client.id || authorizationId !== current.authorization.id)) throw new Invalid("Change the individual or the service of one visit at a time");
      const where =
        changes.place || changes.location || changes.facilityId !== undefined
          ? await whereColumns(tx, { place: changes.place, location: changes.location ?? current.location, facilityId: changes.facilityId !== undefined ? changes.facilityId : current.facility?.id })
          : null;
      const facilityId = where ? where.facilityId : (current.facility?.id ?? null);
      const next = {
        facilityId,
        clientId,
        authorizationId,
        different: changes.different,
        staffId: changes.staffId ?? current.staff.id,
        start: changes.start ?? current.scheduledStart.time,
        end: changes.end ?? current.scheduledEnd.time,
        acknowledge: changes.acknowledge ?? false,
      };
      if (next.end <= next.start) throw new Invalid("The end time must be after the start time");
      const one = targets.length === 1;
      const day = changes.day ?? current.scheduledStart.day;
      const over = one && (await isOver(tx, day, next.end));
      if (retyped && !over) throw new Invalid("This visit already happened, so its times can't be still to come");
      const details = changes.details === undefined ? {} : await detailColumns(tx, authorizationId, changes.details);
      if (over) {
        // What was written there goes with the individual.
        if (retyped && clientId !== current.client.id) throw new Invalid("This visit already happened, so it can't go to another individual");
        const typed = await typedColumns(tx, { ...next, day }, id);
        const flags = [...typed.flags, ...current.flags.filter((x) => x.code === "MILEAGE_EDITED")];
        // Only a visit still waiting, or typed before: a check-in at the same moment wins.
        const done = await tx
          .update(visits)
          .set({ clientId, authorizationId, staffId: next.staffId, ...(retyped ? {} : { status: "in_progress" as const }), ...(clientId === current.client.id ? {} : { seriesId: null }), ...(where ?? {}), ...details, ...typed, flags, ...(retyped ? { scheduledStart: at(day, next.start), scheduledEnd: at(day, next.end) } : {}), updatedAt: new Date(), updatedBy: c.var.userId })
          .where(and(eq(visits.id, id), eq(visits.status, current.status as "scheduled")))
          .returning({ id: visits.id });
        if (!done.length) throw new Invalid("This visit was just checked into. Open it again");
        await tx.insert(auditEvents).values(audit(c, "update", "visit", id, clientId, { fields: Object.keys(changes), typedTimes: true }));
        return visitDetail(tx, id);
      }
      // The rules of a booking are asked again only when the booking changes: writing on its log does not.
      const moved =
        clientId !== current.client.id ||
        authorizationId !== current.authorization.id ||
        next.staffId !== current.staff.id ||
        day !== current.scheduledStart.day ||
        next.start !== current.scheduledStart.time ||
        next.end !== current.scheduledEnd.time ||
        facilityId !== (current.facility?.id ?? null);
      const refused: string[] = [];
      const asks: string[] = [];
      for (const t of moved ? targets : []) {
        const day = one ? (changes.day ?? t.day) : t.day;
        try {
          await checkBooking(tx, { ...next, day }, t.id);
        } catch (e) {
          if (one || !(e instanceof Invalid || e instanceof NeedsOk)) throw e;
          (e instanceof Invalid ? refused : asks).push(`${shortDate(day)}: ${e.message}`);
        }
      }
      if (refused.length) throw new Invalid(`These visits can't be changed:\n${refused.join("\n")}`);
      if (asks.length) throw new NeedsOk(asks.join("\n"));
      for (const t of targets) {
        const day = one ? (changes.day ?? t.day) : t.day;
        await tx
          .update(visits)
          .set({ clientId, authorizationId, staffId: next.staffId, scheduledStart: at(day, next.start), scheduledEnd: at(day, next.end), ...(where ?? {}), ...(t.id === id ? details : {}), ...(clientId === current.client.id ? {} : { seriesId: null }), ...(facilityId === (current.facility?.id ?? null) ? {} : { groupId: null }), updatedAt: new Date(), updatedBy: c.var.userId })
          .where(eq(visits.id, t.id));
      }
      await tx.insert(auditEvents).values(targets.map((t) => audit(c, "update", "visit", t.id, clientId, { fields: Object.keys(changes) })));
      return visitDetail(tx, id);
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", "Not found");
  });

  return r;
}
