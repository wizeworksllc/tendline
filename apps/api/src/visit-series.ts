// SCHED-01, SCHED-02: booking a visit that repeats. Each date the rule names
// runs the checks one booking runs; a date that fails a hard check (it has
// passed, it is outside the authorization or past its units, a holiday, a clash
// with the person's other work) is skipped with the
// reason. The office first gets the list of skipped dates and the warnings that
// ask first (a lapsed credential, hours outside availability) as NEEDS_OK, and
// books the rest by sending the same request with acknowledge.
import { Hono, type Context } from "hono";
import { and, eq, sql } from "drizzle-orm";
import { auditEvents, authorizations, clients, staff, vendorServices, visits, visitSeries, withTenant, type Db, type Tx } from "@tendline/db";
import {
  BOOKABLE_ROLES,
  SERIES_EVERY,
  SERIES_MAX_WEEKS,
  VISIT_LOCATIONS,
  WEEKDAYS,
  type SeriesEvery,
  type SeriesSkipReason,
  type ServiceLogLocationInput,
  type VisitLocation,
  type VisitSeriesInput,
  type VisitSeriesResult,
  type Weekday,
} from "@tendline/contracts";
import { unitsFor, usageResult } from "@tendline/domain";
import { monthName, monthWith } from "./usage.ts";
import { audit } from "./audit.ts";
import { availabilityProblems, facilityClosed } from "./availability.ts";
import { clashFor } from "./facility-sessions.ts";
import { holidayRule } from "./holidays.ts";
import { timeOffWarning } from "./time-off.ts";
import { type Env, zoneOf } from "./http.ts";
import { asBody, clock, id, Invalid, isoDate, NeedsOk, oneOf, parseServiceLogLocation } from "./parse.ts";
import { credentialWarning } from "./staff.ts";
import { addDays, at, minutesApart, viewerToday } from "./time.ts";
import { bookedAs, placeColumns } from "./typed-visits.ts";
import { mustBeOwn, placeOf } from "./visits.ts";
import { openIn } from "./units.ts";

/** The most visits one rule may name: every day of the week for 26 weeks. */
const MAX_VISITS = SERIES_MAX_WEEKS * 7;

const shortDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });

export function parseSeries(raw: unknown): Required<Omit<VisitSeriesInput, "until" | "count" | "facilityId" | "place">> & { until: string | null; count: number | null; facilityId: string | null; place: ServiceLogLocationInput | null } {
  const b = asBody(raw);
  const place = b.place === undefined ? null : parseServiceLogLocation(b.place);
  const weekdays = Array.isArray(b.weekdays) ? [...new Set(b.weekdays)] : [];
  if (!weekdays.length || !weekdays.every((d) => WEEKDAYS.includes(d as Weekday))) throw new Invalid("Choose the days of the week it repeats on");
  const every = Number(b.every);
  if (!SERIES_EVERY.includes(every as SeriesEvery)) throw new Invalid("It repeats every 1, 2, 3 or 4 weeks");
  const day = isoDate(b.day, "First day");
  const until = b.until === undefined || b.until === null || b.until === "" ? null : isoDate(b.until, "Last day");
  const count = b.count === undefined || b.count === null || b.count === "" ? null : Number(b.count);
  if ((until === null) === (count === null)) throw new Invalid("Choose when it ends: on a day, or after a number of visits");
  if (until !== null && until < day) throw new Invalid("The last day is before the first day");
  if (until !== null && until > addDays(day, SERIES_MAX_WEEKS * 7 - 1)) throw new Invalid(`A repeating visit can be booked up to ${SERIES_MAX_WEEKS} weeks ahead`);
  if (count !== null && (!Number.isInteger(count) || count < 1 || count > MAX_VISITS)) throw new Invalid(`The number of visits must be 1 to ${MAX_VISITS}`);
  const start = clock(b.start, "Start time");
  const end = clock(b.end, "End time");
  if (end <= start) throw new Invalid("The end time must be after the start time");
  return {
    clientId: id(b.clientId, "client"),
    authorizationId: id(b.authorizationId, "authorization"),
    staffId: id(b.staffId, "staff member"),
    day,
    start,
    end,
    place,
    location: place ? bookedAs(place.place) : (oneOf(b.location, VISIT_LOCATIONS, "Location") as VisitLocation),
    facilityId: place ? (place.place === "facility" ? place.facilityId : null) : b.facilityId === undefined || b.facilityId === null || b.facilityId === "" ? null : id(b.facilityId, "Facility"),
    weekdays: (weekdays as Weekday[]).sort((a, c) => a - c),
    every: every as SeriesEvery,
    until,
    count,
    acknowledge: b.acknowledge === true,
  };
}

/** SCHED-01: the days the rule names, in order: from the first day, the chosen weekdays of every nth week, until the last day or the count, at most 26 weeks. */
export function seriesDays(r: { day: string; weekdays: Weekday[]; every: number; until: string | null; count: number | null }): string[] {
  const monday = addDays(r.day, -((new Date(`${r.day}T00:00:00Z`).getUTCDay() + 6) % 7));
  const last = r.until ?? addDays(r.day, SERIES_MAX_WEEKS * 7 - 1);
  const out: string[] = [];
  for (let week = 0; week < SERIES_MAX_WEEKS + 1; week += r.every) {
    for (const wd of r.weekdays) {
      const d = addDays(monday, week * 7 + wd - 1);
      if (d < r.day || d > last) continue;
      if (r.count !== null && out.length >= r.count) return out;
      out.push(d);
    }
  }
  return out;
}

type Plan = { day: string; skip: SeriesSkipReason | null; why: string | null };

export function seriesRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);

  /** The checks one booking runs, date by date (SCHED-02). Units are held as the series fills, so later dates see the earlier ones. */
  async function plan(tx: Tx, s: ReturnType<typeof parseSeries>): Promise<{ dates: Plan[]; asks: string[] }> {
    const [client] = await tx.select({ status: clients.status }).from(clients).where(eq(clients.id, s.clientId));
    if (!client) throw new Invalid("Choose the individual");
    if (client.status !== "active") throw new Invalid("Visits can be booked only for active individuals");
    const [auth] = await tx.select().from(authorizations).where(and(eq(authorizations.id, s.authorizationId), eq(authorizations.clientId, s.clientId)));
    if (!auth) throw new Invalid("Choose one of this individual's authorizations");
    if (auth.status === "ended") throw new Invalid("That authorization has ended. Choose an open one, or add the new authorization first");
    const [person] = await tx.select().from(staff).where(eq(staff.id, s.staffId));
    if (!person || !person.active) throw new Invalid("Choose an active staff member");
    if (!person.roles.some((role) => (BOOKABLE_ROLES as readonly string[]).includes(role))) throw new Invalid(`${person.name} is not a consultant or BCBA, so cannot be booked for visits`);
    const [unit] = await tx.select({ unit: vendorServices.unit }).from(vendorServices).where(eq(vendorServices.id, auth.vendorServiceId));
    // D-177: units written by the month are left in each month, the rest over all the dates. Held as the series fills.
    const leftBy = new Map<string, number>();
    const leftFor = async (month: string) => {
      const known = leftBy.get(month) ?? leftBy.get("total");
      if (known !== undefined) return known;
      const { open, held, period } = await openIn(tx, auth, unit!.unit, month);
      leftBy.set(period === "month" ? month : "total", open - held);
      return open - held;
    };
    const take = (month: string, units: number) => {
      const key = leftBy.has("total") ? "total" : month;
      leftBy.set(key, leftBy.get(key)! - units);
    };

    const days = seriesDays(s);
    if (!days.length) throw new Invalid("The rule names no dates. Check the days of the week and when it ends");
    const [today] = await tx.execute<{ d: string }>(sql`select ${viewerToday} as d`);
    const dates: Plan[] = [];
    let outside = 0;
    let suits = 0;
    let avoid = 0;
    let closed = 0;
    const byMonth = new Map<string, { authorized: number; scheduled: number }>();
    const overMonths = new Set<string>();
    const place = s.location === "facility" ? s.facilityId : null;
    const credentials = new Set<string>();
    for (const day of days) {
      const from = at(day, s.start);
      const to = at(day, s.end);
      const [when] = await tx.execute<{ service: string; minutes: number }>(sql`select (${from})::date::text as service, ${minutesApart(from, to)} as minutes`);
      const service = when!.service;
      const needs = unitsFor(when!.minutes, unit!.unit);
      const skip = (reason: SeriesSkipReason, why: string) => dates.push({ day, skip: reason, why });
      if (day < today!.d) { skip("past", "the date has passed"); continue; }
      if (service < auth.startDate || service > auth.endDate) { skip("auth_dates", `outside authorization ${auth.number}`); continue; }
      if (needs > (await leftFor(service.slice(0, 7)))) { skip("auth_units", `authorization ${auth.number} has no units left for it`); continue; }
      const holiday = await holidayRule(tx, service, auth.id);
      if (holiday) { skip("holiday", holiday.replace(/\.$/, "")); continue; }
      const clash = await clashFor(tx, s.staffId, from, to);
      if (clash) { skip("clash", `${person.name} already has ${clash}`); continue; }
      // PTO-03: a date in the person's approved time off is not booked.
      const off = await timeOffWarning(tx, s.staffId, from, to);
      if (off) { skip("time_off", off.replace(/\.$/, "")); continue; }
      take(service.slice(0, 7), needs);
      // VISIT-31, D-178: each month against its approved units, with the dates already in this series.
      const month = service.slice(0, 7);
      const had = byMonth.get(month) ?? (await monthWith(tx, { ...auth, unitsAuthorized: auth.unitsApproved }, unit!.unit, month));
      byMonth.set(month, { authorized: had.authorized, scheduled: had.scheduled + needs });
      if (usageResult({ authorized: had.authorized, scheduled: had.scheduled + needs }, unit!.unit).result === "over") overMonths.add(month);
      dates.push({ day, skip: null, why: null });
      const credential = await credentialWarning(tx, s.staffId, service);
      if (credential) credentials.add(credential);
      const p = await availabilityProblems(tx, s.staffId, s.clientId, from, to);
      if (p.staff) outside += 1;
      if (p.clientSuits) suits += 1;
      if (p.clientAvoid) avoid += 1;
      if (place && (await facilityClosed(tx, place, from, to))) closed += 1;
    }
    const n = (k: number) => (k === 1 ? "1 visit is" : `${k} visits are`);
    const asks = [
      ...credentials,
      outside ? `${n(outside)} outside the hours ${person.name} can work.` : null,
      suits ? `${n(suits)} outside the times that suit the individual.` : null,
      avoid ? `${n(avoid)} at a time the individual asked to avoid.` : null,
      overMonths.size ? `More is scheduled than approved in ${[...overMonths].map(monthName).join(", ")}.` : null,
      closed ? `${n(closed)} at a time the facility is closed.` : null,
    ].filter((x): x is string => x !== null);
    return { dates, asks };
  }

  r.post("/visits/series", async (c) => {
    const s = parseSeries(await c.req.json().catch(() => null));
    mustBeOwn(c, s.staffId);
    const body = await inTenant(c, async (tx): Promise<VisitSeriesResult> => {
      const { dates, asks } = await plan(tx, s);
      const ok = dates.filter((d) => !d.skip);
      const skipped = dates.filter((d) => d.skip);
      const lines = skipped.map((d) => `${shortDate(d.day)}: ${d.why}`);
      if (!ok.length) throw new Invalid(`None of these dates can be booked.\n${lines.join("\n")}`);
      if (!s.acknowledge && (skipped.length || asks.length)) {
        const head = skipped.length ? [`${skipped.length} of ${dates.length} dates will not be booked:`, ...lines] : [];
        throw new NeedsOk([...head, ...asks, `Tick the box and book again to book the other ${ok.length}.`].join("\n"));
      }
      const where = s.place ? await placeColumns(tx, s.place) : { locationType: s.location, facilityId: await placeOf(tx, s.location, s.facilityId) };
      const [series] = await tx
        .insert(visitSeries)
        .values({
          clientId: s.clientId,
          authorizationId: s.authorizationId,
          staffId: s.staffId,
          weekdays: s.weekdays,
          everyWeeks: s.every,
          firstDay: s.day,
          untilDay: s.until,
          visitCount: s.count,
          startTime: s.start,
          endTime: s.end,
          createdBy: c.var.userId,
        })
        .returning({ id: visitSeries.id });
      const made = await tx
        .insert(visits)
        .values(
          ok.map((d) => ({
            clientId: s.clientId,
            authorizationId: s.authorizationId,
            staffId: s.staffId,
            scheduledStart: at(d.day, s.start),
            scheduledEnd: at(d.day, s.end),
            ...where,
            seriesId: series!.id,
            createdBy: c.var.userId,
            updatedBy: c.var.userId,
          })),
        )
        .returning({ id: visits.id, start: visits.scheduledStart });
      await tx.insert(auditEvents).values(made.map((v) => audit(c, "create", "visit", v.id, s.clientId, { series: series!.id })));
      const first = [...made].sort((a, b) => a.start.getTime() - b.start.getTime())[0]!;
      return { seriesId: series!.id, firstVisitId: first.id, made: made.length, skipped: skipped.map((d) => ({ day: d.day, reason: d.skip! })) };
    });
    return c.json(body, 201);
  });

  return r;
}

