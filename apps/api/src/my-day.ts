// What the consultant's Today adds to the visits themselves (VISIT-01, D-92):
// where each stop is and the drive to it, visits whose address changed, the
// week's hours and miles, the words on notes sent back, and the on-call shift. Points stay inside the platform: the router is
// our own (integrations.md), and none of this leaves in a log.
import { and, asc, desc, eq, gt, inArray, isNotNull, lt, ne, notInArray, sql } from "drizzle-orm";
import { approvals, authorizations, clients, facilities, facilitySessions, onCallShifts, staff, trips, vendorServices, visits, type Tx } from "@tendline/db";
import type { FacilitySession, MyDay, MyDrive, MyStop, MyUnitsLeft } from "@tendline/contracts";
import type { RoutingAdapter } from "@tendline/adapter-routing";
import { crisisPlans } from "./my-clients.ts";
import { local, split } from "./time.ts";
import { LATE_AFTER, type Row } from "./visits.ts";
import { monthOfVisit, unitsLeftIn, unitsPeriodOf } from "./units.ts";

type Point = { lat: number; lng: number };

/** Minutes to leave before a visit beyond the drive itself: parking and the walk to the door. */
const SPARE_MINUTES = 5;

const point = (lat: number | null, lng: number | null): Point | null => (lat !== null && lng !== null ? { lat, lng } : null);

/** "08:00" less the drive and the spare minutes, rounded down to 5 minutes; never before midnight. */
export function leaveBy(start: string, driveMinutes: number): string {
  const [h, m] = start.split(":").map(Number) as [number, number];
  const at = Math.max(0, Math.floor((h * 60 + m - driveMinutes - SPARE_MINUTES) / 5) * 5);
  return `${String(Math.floor(at / 60)).padStart(2, "0")}:${String(at % 60).padStart(2, "0")}`;
}

/** A visit or a facility session with its place, as Today needs it. */
interface Place {
  stop: MyStop;
  /** "2026-12-10T09:04" on the reader's clock. */
  start: string;
  /** Checked in, or over some other way: nobody drives there any more. */
  started: boolean;
  point: Point | null;
}

/**
 * Where each stop is, in time order. A visit or session at a facility is at
 * the facility; a visit at home is at the client's address. A community visit
 * has no place on file. The address is left out once the stop is done.
 */
export async function placesFor(tx: Tx, rows: Row[], sessions: FacilitySession[]): Promise<Place[]> {
  const clientIds = [...new Set(rows.map((r) => r.v.clientId))];
  const facilityIds = [...new Set([...rows.map((r) => r.v.facilityId), ...sessions.map((s) => s.facility.id)].filter((x): x is string => x !== null))];
  const homes = clientIds.length
    ? await tx.select({ id: clients.id, line: clients.addressLine, city: clients.city, lat: clients.addressLat, lng: clients.addressLng }).from(clients).where(inArray(clients.id, clientIds))
    : [];
  const sites = facilityIds.length
    ? await tx.select({ id: facilities.id, name: facilities.name, line: facilities.addressLine, city: facilities.city, lat: facilities.addressLat, lng: facilities.addressLng }).from(facilities).where(inArray(facilities.id, facilityIds))
    : [];
  const plans = await crisisPlans(tx, clientIds);
  const lateSessions = sessions.length
    ? await tx
        .select({ id: facilitySessions.id })
        .from(facilitySessions)
        .where(and(inArray(facilitySessions.id, sessions.map((s) => s.id)), eq(facilitySessions.status, "scheduled"), sql`${facilitySessions.scheduledStart} < now() - ${LATE_AFTER}`))
    : [];
  const place = (at: (typeof homes)[number] | undefined, done: boolean) => ({
    address: at?.line && !done ? { line: at.line, city: at.city } : null,
    point: at ? point(at.lat, at.lng) : null,
  });
  return [
    ...rows.map((r): Place => {
      const site = sites.find((x) => x.id === r.v.facilityId);
      const open = r.v.status === "scheduled" || (r.v.status === "in_progress" && !r.v.checkOutAt);
      const { address, point: where } = place(site ?? (r.v.locationType === "home" ? homes.find((x) => x.id === r.v.clientId) : undefined), !open);
      return { stop: { id: r.v.id, facility: site?.name ?? null, address, planId: plans.get(r.v.clientId)?.id ?? null, late: r.late }, start: r.start!, started: r.v.status !== "scheduled", point: where };
    }),
    ...sessions.map((s): Place => {
      const { address, point: where } = place(sites.find((x) => x.id === s.facility.id), s.status === "done");
      return { stop: { id: s.id, facility: s.facility.name, address, planId: null, late: lateSessions.some((x) => x.id === s.id) }, start: `${s.scheduledStart.day}T${s.scheduledStart.time}`, started: s.status !== "scheduled", point: where };
    }),
  ].sort((a, b) => a.start.localeCompare(b.start));
}

/**
 * The drive to each of the day's stops: from the stop before it, or from the
 * person's start point for the first. No drive to or from a stop with no point
 * on file, or between two stops at one place.
 */
export async function drivesFor(tx: Tx, routing: RoutingAdapter, me: string, places: Place[]): Promise<MyDrive[]> {
  if (!places.length) return [];
  const [person] = await tx.select({ lat: staff.startLat, lng: staff.startLng }).from(staff).where(eq(staff.id, me));
  const drives = await Promise.all(
    places.map(async (p, i): Promise<MyDrive | null> => {
      const from = i ? places[i - 1]!.point : person ? point(person.lat, person.lng) : null;
      if (!from || !p.point || (from.lat === p.point.lat && from.lng === p.point.lng)) return null;
      const road = await routing.roadMiles(from, p.point);
      return road && { stopId: p.stop.id, miles: road.miles, minutes: road.minutes, estimated: road.estimated, leaveBy: leaveBy(p.start.slice(11, 16), road.minutes), done: p.started };
    }),
  );
  return drives.filter((d) => d !== null);
}

/** Today's visits whose client's address changed after this person last checked in with that client. */
export async function newAddressFor(tx: Tx, me: string, todays: { v: Pick<Row["v"], "id" | "clientId" | "status"> }[]): Promise<string[]> {
  const ids = [...new Set(todays.filter((r) => r.v.status === "scheduled").map((r) => r.v.clientId))];
  if (!ids.length) return [];
  const changed = await tx
    .select({ id: clients.id, at: clients.addressChangedAt })
    .from(clients)
    .where(and(inArray(clients.id, ids), isNotNull(clients.addressChangedAt)));
  const out: string[] = [];
  for (const c of changed) {
    const [last] = await tx
      .select({ at: visits.checkInAt })
      .from(visits)
      .where(and(eq(visits.staffId, me), eq(visits.clientId, c.id), isNotNull(visits.checkInAt), lt(visits.checkInAt, sql`now()`)))
      .orderBy(desc(visits.checkInAt))
      .limit(1);
    // Never visited: the address is new to them anyway, and the visit says where it is.
    if (last?.at && c.at! > last.at) out.push(...todays.filter((r) => r.v.clientId === c.id && r.v.status === "scheduled").map((r) => r.v.id));
  }
  return out;
}

/**
 * The units left on the authorization of each of today's visits still to do
 * (not started, or under way and not checked out), as the field client page
 * counts them: authorized less used, never below 0. By the month, in the
 * visit's own month (D-177).
 */
export async function unitsLeftFor(tx: Tx, todays: Row[]): Promise<MyUnitsLeft[]> {
  const toDo = todays.filter((r) => r.v.status === "scheduled" || (r.v.status === "in_progress" && !r.v.checkOutAt));
  const ids = [...new Set(toDo.map((r) => r.v.id))];
  if (!ids.length) return [];
  const rows = await tx
    .select({
      visitId: visits.id,
      left: sql<number>`greatest(0, ${unitsLeftIn(authorizations.id, monthOfVisit(visits.scheduledStart))})::float8`,
      // D-178: the consultant works to the approved units.
      authorized: authorizations.unitsApproved,
      unitsPeriod: unitsPeriodOf(authorizations.vendorServiceId),
      unit: vendorServices.unit,
      endDate: authorizations.endDate,
    })
    .from(visits)
    .innerJoin(authorizations, eq(authorizations.id, visits.authorizationId))
    .innerJoin(vendorServices, eq(vendorServices.id, authorizations.vendorServiceId))
    .where(inArray(visits.id, ids));
  const byVisit = new Map(rows.map((x) => [x.visitId, x]));
  return toDo.flatMap((r) => {
    const a = byVisit.get(r.v.id);
    return a ? [{ ...a, left: Number(a.left) }] : [];
  });
}

/**
 * This week, Monday to Sunday on the reader's clock, visits and facility
 * sessions together: minutes of checked-in work, minutes booked (not cancelled
 * or missed), and the miles recorded at check-out.
 */
export async function weekFor(tx: Tx, me: string): Promise<MyDay["week"]> {
  const monday = sql`(date_trunc('week', app.viewer_today())::timestamp at time zone app.viewer_zone())`;
  const within = (at: typeof visits.checkInAt | typeof facilitySessions.checkInAt | typeof visits.scheduledStart | typeof facilitySessions.scheduledStart) =>
    sql`${at} >= ${monday} and ${at} < ${monday} + interval '7 days'`;
  const worked = (inAt: typeof visits.checkInAt | typeof facilitySessions.checkInAt, outAt: typeof visits.checkOutAt | typeof facilitySessions.checkOutAt) =>
    sql<string>`coalesce(sum(extract(epoch from (least(coalesce(${outAt}, now()), ${monday} + interval '7 days') - ${inAt})) / 60) filter (where ${within(inAt)}), 0)`;
  const booked = (start: typeof visits.scheduledStart | typeof facilitySessions.scheduledStart, end: typeof visits.scheduledEnd | typeof facilitySessions.scheduledEnd) =>
    sql<string>`coalesce(sum(extract(epoch from (${end} - ${start})) / 60) filter (where ${within(start)}), 0)`;
  const miles = (start: typeof visits.scheduledStart | typeof facilitySessions.scheduledStart) => sql<string>`coalesce(sum(${trips.claimedMiles}) filter (where ${within(start)}), 0)`;
  const [v] = await tx
    .select({ worked: worked(visits.checkInAt, visits.checkOutAt), booked: booked(visits.scheduledStart, visits.scheduledEnd), miles: sql<string>`coalesce(sum(${trips.claimedMiles}) filter (where ${within(visits.scheduledStart)} and ${visits.checkInAt} is not null), 0)` })
    .from(visits)
    .leftJoin(trips, eq(trips.visitId, visits.id))
    .where(and(eq(visits.staffId, me), notInArray(visits.status, ["cancelled", "missed"]), sql`(${within(visits.checkInAt)} or ${within(visits.scheduledStart)})`));
  const [s] = await tx
    .select({ worked: worked(facilitySessions.checkInAt, facilitySessions.checkOutAt), booked: booked(facilitySessions.scheduledStart, facilitySessions.scheduledEnd), miles: miles(facilitySessions.scheduledStart) })
    .from(facilitySessions)
    .leftJoin(trips, eq(trips.sessionId, facilitySessions.id))
    .where(and(eq(facilitySessions.staffId, me), ne(facilitySessions.status, "cancelled"), sql`(${within(facilitySessions.checkInAt)} or ${within(facilitySessions.scheduledStart)})`));
  const both = (key: "worked" | "booked" | "miles") => Math.max(0, Number(v?.[key] ?? 0) + Number(s?.[key] ?? 0));
  return { minutes: Math.round(both("worked")), booked: Math.round(both("booked")), miles: Math.round(both("miles") * 10) / 10 };
}

/** APPR-03: the reviewer's last words on each of these visits that is sent back. */
export async function sentBackWords(tx: Tx, rows: { v: Pick<Row["v"], "id" | "status"> }[]): Promise<MyDay["sentBack"]> {
  const ids = rows.filter((r) => r.v.status === "sent_back").map((r) => r.v.id);
  if (!ids.length) return [];
  const last = await tx
    .selectDistinctOn([approvals.visitId], { visitId: approvals.visitId, words: approvals.comment, by: staff.name })
    .from(approvals)
    .leftJoin(staff, eq(staff.id, approvals.decidedBy))
    .where(and(inArray(approvals.visitId, ids), eq(approvals.decision, "sent_back")))
    .orderBy(approvals.visitId, desc(approvals.decidedAt));
  return last.flatMap((x) => (x.words ? [{ visitId: x.visitId, by: x.by, words: x.words }] : []));
}

/** CRISIS-01: the person's shift now, or their next one that starts within a week. */
export async function onCallFor(tx: Tx, me: string): Promise<MyDay["onCall"]> {
  const [shift] = await tx
    .select({ start: local(onCallShifts.startsAt), end: local(onCallShifts.endsAt), now: sql<boolean>`${onCallShifts.startsAt} <= now()` })
    .from(onCallShifts)
    .where(and(eq(onCallShifts.staffId, me), gt(onCallShifts.endsAt, sql`now()`), sql`${onCallShifts.startsAt} < now() + interval '7 days'`))
    .orderBy(asc(onCallShifts.startsAt))
    .limit(1);
  return shift ? { start: split(shift.start)!, end: split(shift.end)!, now: shift.now } : null;
}
