// The trip that arrived at a visit or a facility session, and its miles
// (EXP-01, EXP-02, EXP-04, Q-29). Recorded at check-in from the routing
// adapter; the consultant may claim different miles until they are paid, and
// the office may on a visit (D-164, D-175).
import { and, desc, eq, inArray, isNotNull, lte, ne, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { clients, facilities, facilitySessions, mileageRates, staff, trips, visits, type Tx } from "@tendline/db";
import type { AgencyRules, GeoPoint, VisitFlag, VisitTrip } from "@tendline/contracts";
import { commuteOff, mileageCents, mileageEdited, tripStart, workedOutMiles } from "@tendline/domain";
import type { RoutingAdapter } from "@tendline/adapter-routing";
import { Invalid, parseMileageClaim } from "./parse.ts";

const fromSession = alias(facilitySessions, "from_session");

type StopId = Pick<Stop, "kind" | "id">;
const tripAt = (stop: StopId) => eq(stop.kind === "visit" ? trips.visitId : trips.sessionId, stop.id);

/** The trip to one visit or facility session, as its screens show it. */
export async function tripOf(tx: Tx, stop: StopId): Promise<VisitTrip | null> {
  const [row] = await tx
    .select({ t: trips, first: clients.firstName, last: clients.lastName, facility: facilities.name })
    .from(trips)
    .leftJoin(visits, eq(visits.id, trips.fromVisitId))
    .leftJoin(clients, eq(clients.id, visits.clientId))
    .leftJoin(fromSession, eq(fromSession.id, trips.fromSessionId))
    .leftJoin(facilities, eq(facilities.id, fromSession.facilityId))
    .where(tripAt(stop));
  if (!row) return null;
  const t = row.t;
  return {
    from: t.fromKind,
    fromClient: t.fromKind === "visit" && row.first && row.last ? { firstName: row.first, lastName: row.last } : null,
    fromFacility: t.fromKind === "session" ? row.facility : null,
    roadMiles: t.roadMiles,
    estimated: t.estimated,
    commuteMiles: t.commuteMiles,
    calculatedMiles: t.calculatedMiles,
    claimedMiles: t.claimedMiles,
    editReason: t.editReason,
    rateMills: t.rateMills,
    amountCents: t.rateMills === null ? null : mileageCents(t.claimedMiles, t.rateMills),
  };
}

type Stop = { kind: "visit" | "session"; id: string; staffId: string };
type Earlier = { kind: "visit" | "session"; id: string; at: Date; point: { lat: number; lng: number } | null };
type Place = { outLat: number | null; outLng: number | null; inLat: number | null; inLng: number | null };

/** Where a person left a stop: where they checked out, else where they checked in. */
const leftFrom = (r: Place) =>
  r.outLat !== null && r.outLng !== null ? { lat: r.outLat, lng: r.outLng } : r.inLat !== null && r.inLng !== null ? { lat: r.inLat, lng: r.inLng } : null;

/**
 * The person's last stop earlier the same day (the agency's day the stop was
 * checked into; D-26: a mileage day is a money day): a visit, or a facility
 * session when the agency pays session mileage (Q-29).
 */
async function earlierStop(tx: Tx, stop: Stop, checkedIn: ReturnType<typeof sql>, rules: AgencyRules): Promise<Earlier | null> {
  const sameDay = (col: typeof visits.checkInAt | typeof facilitySessions.checkInAt) => sql`${col} >= date_trunc('day', ${checkedIn}) and ${col} < ${checkedIn}`;
  const [visit] = await tx
    .select({ id: visits.id, at: visits.checkInAt, outLat: visits.checkOutLat, outLng: visits.checkOutLng, inLat: visits.checkInLat, inLng: visits.checkInLng })
    .from(visits)
    .where(and(eq(visits.staffId, stop.staffId), stop.kind === "visit" ? ne(visits.id, stop.id) : undefined, isNotNull(visits.checkInAt), sameDay(visits.checkInAt)))
    .orderBy(desc(visits.checkInAt))
    .limit(1);
  const [session] = rules.mileageFacilitySessions
    ? await tx
        .select({
          id: facilitySessions.id,
          at: facilitySessions.checkInAt,
          outLat: facilitySessions.checkOutLat,
          outLng: facilitySessions.checkOutLng,
          inLat: facilitySessions.checkInLat,
          inLng: facilitySessions.checkInLng,
        })
        .from(facilitySessions)
        .where(
          and(
            eq(facilitySessions.staffId, stop.staffId),
            stop.kind === "session" ? ne(facilitySessions.id, stop.id) : undefined,
            isNotNull(facilitySessions.checkInAt),
            sameDay(facilitySessions.checkInAt),
          ),
        )
        .orderBy(desc(facilitySessions.checkInAt))
        .limit(1)
    : [];
  const options: Earlier[] = [
    ...(visit ? [{ kind: "visit" as const, id: visit.id, at: visit.at!, point: leftFrom(visit) }] : []),
    ...(session ? [{ kind: "session" as const, id: session.id, at: session.at!, point: leftFrom(session) }] : []),
  ];
  return options.sort((a, b) => b.at.getTime() - a.at.getTime())[0] ?? null;
}

/**
 * EXP-01, Q-29: at check-in, the trip from the person's last stop today, or
 * from their start point for the first stop. A stop is a visit, or a facility
 * session when the agency pays session mileage.
 */
export async function recordTrip(tx: Tx, routing: RoutingAdapter, stop: Stop, to: GeoPoint | null, rules: AgencyRules, by: string): Promise<VisitFlag | null> {
  const checkedIn =
    stop.kind === "visit"
      ? sql`(select vv.check_in_at from app.visits vv where vv.id = ${stop.id})`
      : sql`(select ss.check_in_at from app.facility_sessions ss where ss.id = ${stop.id})`;
  // D-175: an agency that does not pay for miles has none worked out.
  if (!rules.payMiles) return null;
  const prev = await earlierStop(tx, stop, checkedIn, rules);
  const [person] = await tx
    .select({ lat: staff.startLat, lng: staff.startLng, commute: staff.commuteMiles })
    .from(staff)
    .where(eq(staff.id, stop.staffId));
  const start = tripStart(prev?.kind ?? null, rules);
  const fromPoint =
    start === "visit" || start === "session"
      ? prev!.point
      : start === "home" && person?.lat != null && person.lng != null
        ? { lat: person.lat, lng: person.lng }
        : null;
  // VISIT-38 (D-180): from one visit of a day at one location to the next, nobody drives: the day's drive is on its first visit.
  const stayed = start === "visit" && stop.kind === "visit" && (await sameDay(tx, stop.id, prev!.id));
  const road = stayed ? { miles: 0, estimated: false } : start !== "none" && fromPoint && to ? await routing.roadMiles(fromPoint, to) : null;
  const commute = person?.commute ?? 0;
  const calculated = workedOutMiles(start, road?.miles ?? null, commute, rules);
  const trip = {
    visitId: stop.kind === "visit" ? stop.id : null,
    sessionId: stop.kind === "session" ? stop.id : null,
    fromKind: start,
    fromVisitId: start === "visit" ? prev!.id : null,
    fromSessionId: start === "session" ? prev!.id : null,
    fromLat: fromPoint?.lat ?? null,
    fromLng: fromPoint?.lng ?? null,
    toLat: to?.lat ?? null,
    toLng: to?.lng ?? null,
    roadMiles: road?.miles ?? null,
    estimated: road?.estimated ?? false,
    commuteMiles: commuteOff(start, road?.miles ?? null, commute, rules),
    calculatedMiles: calculated,
    claimedMiles: calculated ?? 0,
    rateMills: await rateOnDay(tx, checkedIn),
    updatedBy: by,
  } satisfies typeof trips.$inferInsert;
  const [typed] = stop.kind === "visit" ? await tx.select().from(trips).where(eq(trips.visitId, stop.id)) : [];
  if (!typed) {
    await tx.insert(trips).values(trip);
    return null;
  }
  // D-170: miles typed before the visit stay as typed, beside the worked-out ones, and the office looks when they differ.
  const claimedMiles = typed.claimedMiles > 0 ? typed.claimedMiles : trip.claimedMiles;
  const differs = calculated !== null && claimedMiles !== calculated;
  await tx.update(trips).set({ ...trip, claimedMiles, editReason: typed.editReason ?? (differs ? BEFORE : null), updatedAt: new Date() }).where(eq(trips.id, typed.id));
  return typed.claimedMiles > 0 && calculated !== null && mileageEdited(calculated, claimedMiles, rules) ? { code: "MILEAGE_EDITED", workedOutMiles: calculated, claimedMiles } : null;
}

/** VISIT-38: two visits booked in the same day at one location. */
async function sameDay(tx: Tx, a: string, b: string): Promise<boolean> {
  const rows = await tx.select({ group: visits.groupId }).from(visits).where(inArray(visits.id, [a, b]));
  return rows.length === 2 && rows[0]!.group !== null && rows[0]!.group === rows[1]!.group;
}

/** The reason kept for miles typed before anything could be worked out. */
const BEFORE = "Typed before the visit";

/** The rate in effect on the stop's day, not on the day the trip is worked out (an offline check-in can arrive later). */
async function rateOnDay(tx: Tx, checkedIn: SQL): Promise<number | null> {
  const [rate] = await tx
    .select({ mills: mileageRates.rateMills })
    .from(mileageRates)
    .where(lte(mileageRates.effectiveFrom, sql`(${checkedIn})::date`))
    .orderBy(desc(mileageRates.effectiveFrom))
    .limit(1);
  return rate?.mills ?? null;
}

/** D-164: a visit whose times were typed, or one booked ahead, has no trip worked out. This is where its typed miles go. */
async function typedTrip(tx: Tx, stop: StopId, by: string) {
  const day =
    stop.kind === "visit"
      ? sql`(select coalesce(vv.check_in_at, vv.scheduled_start) from app.visits vv where vv.id = ${stop.id})`
      : sql`(select coalesce(ss.check_in_at, ss.scheduled_start) from app.facility_sessions ss where ss.id = ${stop.id})`;
  const at = stop.kind === "visit" ? { visitId: stop.id } : { sessionId: stop.id };
  const [trip] = await tx.insert(trips).values({ ...at, fromKind: "typed", claimedMiles: 0, rateMills: await rateOnDay(tx, day), updatedBy: by }).returning();
  return trip!;
}

/**
 * EXP-02, D-164: claims different miles for a stop, adds them where none were
 * worked out, or takes them off (0). `paid`: the agency pays for this drive;
 * when it does not, only miles recorded before can change (D-175). `own`: the
 * person who drove. Gives back the stop's flags with the change in them.
 */
export async function claimMiles(tx: Tx, stop: Stop, raw: unknown, x: { rules: AgencyRules; paid: boolean; own: boolean; by: string; flags: VisitFlag[] }) {
  const [had] = await tx.select().from(trips).where(tripAt(stop));
  if (!x.paid && !had?.claimedMiles) throw new Invalid("The agency does not pay for these miles");
  const claim = parseMileageClaim(raw, had?.calculatedMiles ?? null);
  const trip = had ?? (await typedTrip(tx, stop, x.by));
  // EXP-01: miles typed for a first trip from home whose road distance is unknown are the whole drive, so the usual commute comes off them as it would off a worked-out distance.
  let commuteMiles = trip.commuteMiles;
  if (trip.fromKind === "home" && trip.roadMiles === null) {
    const [person] = await tx.select({ commute: staff.commuteMiles }).from(staff).where(eq(staff.id, stop.staffId));
    commuteMiles = x.rules.mileageDeductCommute ? Math.min(person?.commute ?? 0, claim.claimedMiles) : 0;
    claim.claimedMiles = Math.round((claim.claimedMiles - commuteMiles) * 10) / 10;
  }
  // The flag asks the office to look, so miles the office typed carry none, nor do none at all.
  const flagged = x.own && trip.fromKind !== "typed" && claim.claimedMiles > 0 && mileageEdited(trip.calculatedMiles, claim.claimedMiles, x.rules);
  await tx
    .update(trips)
    .set({ claimedMiles: claim.claimedMiles, commuteMiles, editReason: claim.reason, updatedAt: new Date(), updatedBy: x.by })
    .where(eq(trips.id, trip.id));
  const flags: VisitFlag[] = [
    ...x.flags.filter((f) => f.code !== "MILEAGE_EDITED"),
    ...(flagged ? [{ code: "MILEAGE_EDITED" as const, workedOutMiles: trip.calculatedMiles, claimedMiles: claim.claimedMiles }] : []),
  ];
  return { flags, said: { mileage: claim.claimedMiles, was: had?.claimedMiles ?? null, flagged, reasonGiven: Boolean(claim.reason) } };
}
