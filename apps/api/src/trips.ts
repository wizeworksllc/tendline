// The trip that arrived at a visit, and its miles (EXP-01, EXP-02, EXP-04).
// Recorded at check-in from the routing adapter; the consultant may claim
// different miles with a reason until the note is signed.
import { and, desc, eq, isNotNull, lte, ne, sql } from "drizzle-orm";
import { clients, mileageRates, staff, trips, visits, type Tx } from "@tendline/db";
import type { AgencyRules, GeoPoint, VisitTrip } from "@tendline/contracts";
import { commuteOff, mileageCents, tripStart, workedOutMiles } from "@tendline/domain";
import type { RoutingAdapter } from "@tendline/adapter-routing";

/** The trip for one visit, as the visit screens and the visit record show it. */
export async function tripOf(tx: Tx, visitId: string): Promise<VisitTrip | null> {
  const [row] = await tx
    .select({ t: trips, first: clients.firstName, last: clients.lastName })
    .from(trips)
    .leftJoin(visits, eq(visits.id, trips.fromVisitId))
    .leftJoin(clients, eq(clients.id, visits.clientId))
    .where(eq(trips.visitId, visitId));
  if (!row) return null;
  const t = row.t;
  return {
    from: t.fromKind,
    fromClient: t.fromKind === "visit" && row.first && row.last ? { firstName: row.first, lastName: row.last } : null,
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

/**
 * EXP-01: at check-in, the trip from the person's last visit today (where they
 * checked out, else in), or from their start point for the first visit.
 */
export async function recordTrip(
  tx: Tx,
  routing: RoutingAdapter,
  v: { id: string; staffId: string },
  to: GeoPoint | null,
  rules: AgencyRules,
  by: string,
): Promise<void> {
  const checkedIn = sql`(select vv.check_in_at from app.visits vv where vv.id = ${v.id})`;
  const [prev] = await tx
    .select({ id: visits.id, outLat: visits.checkOutLat, outLng: visits.checkOutLng, inLat: visits.checkInLat, inLng: visits.checkInLng })
    .from(visits)
    .where(
      and(
        eq(visits.staffId, v.staffId),
        ne(visits.id, v.id),
        isNotNull(visits.checkInAt),
        // Earlier the same day: the agency's day this visit was checked into (D-26: a mileage day is a money day).
        sql`${visits.checkInAt} >= date_trunc('day', ${checkedIn}) and ${visits.checkInAt} < ${checkedIn}`,
      ),
    )
    .orderBy(desc(visits.checkInAt))
    .limit(1);
  const [person] = await tx
    .select({ lat: staff.startLat, lng: staff.startLng, commute: staff.commuteMiles })
    .from(staff)
    .where(eq(staff.id, v.staffId));
  const start = tripStart(!!prev, rules);
  const fromPoint =
    start === "visit"
      ? prev!.outLat !== null && prev!.outLng !== null
        ? { lat: prev!.outLat, lng: prev!.outLng }
        : prev!.inLat !== null && prev!.inLng !== null
          ? { lat: prev!.inLat, lng: prev!.inLng }
          : null
      : start === "home" && person?.lat != null && person.lng != null
        ? { lat: person.lat, lng: person.lng }
        : null;
  const road = start !== "none" && fromPoint && to ? await routing.roadMiles(fromPoint, to) : null;
  const commute = person?.commute ?? 0;
  const calculated = workedOutMiles(start, road?.miles ?? null, commute, rules);
  const [rate] = await tx
    .select({ mills: mileageRates.rateMills })
    .from(mileageRates)
    // The rate in effect on the visit's day, not on the day the trip is worked out (an offline check-in can arrive later).
    .where(lte(mileageRates.effectiveFrom, sql`(${checkedIn})::date`))
    .orderBy(desc(mileageRates.effectiveFrom))
    .limit(1);
  await tx.insert(trips).values({
    visitId: v.id,
    fromKind: start,
    fromVisitId: start === "visit" ? prev!.id : null,
    fromLat: fromPoint?.lat ?? null,
    fromLng: fromPoint?.lng ?? null,
    toLat: to?.lat ?? null,
    toLng: to?.lng ?? null,
    roadMiles: road?.miles ?? null,
    estimated: road?.estimated ?? false,
    commuteMiles: commuteOff(start, road?.miles ?? null, commute, rules),
    calculatedMiles: calculated,
    claimedMiles: calculated ?? 0,
    rateMills: rate?.mills ?? null,
    updatedBy: by,
  });
}
