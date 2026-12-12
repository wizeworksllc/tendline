// What the consultant's Today adds to the visits themselves (VISIT-01): the
// drive to each visit and when to leave, visits whose address changed, and
// the hours worked this week. Points stay inside the platform: the router is
// our own (integrations.md), and none of this leaves in a log.
import { and, desc, eq, inArray, isNotNull, lt, sql } from "drizzle-orm";
import { authorizations, clients, facilities, facilitySessions, staff, vendorServices, visits, type Tx } from "@tendline/db";
import type { MyDrive, MyUnitsLeft } from "@tendline/contracts";
import type { RoutingAdapter } from "@tendline/adapter-routing";
import type { Row } from "./visits.ts";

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

/**
 * The drive to each of today's visits not started yet: from the visit before
 * it, or from the person's start point for the first. A visit at a facility
 * is the facility's point; one at home is the client's address. School and
 * community visits have no point on file, so no drive is shown to or from them.
 */
export async function drivesFor(tx: Tx, routing: RoutingAdapter, me: string, todays: Row[]): Promise<MyDrive[]> {
  if (!todays.some((r) => r.v.status === "scheduled")) return [];
  const clientIds = [...new Set(todays.map((r) => r.v.clientId))];
  const facilityIds = [...new Set(todays.map((r) => r.v.facilityId).filter((x): x is string => x !== null))];
  const [person] = await tx.select({ lat: staff.startLat, lng: staff.startLng }).from(staff).where(eq(staff.id, me));
  const homes = await tx.select({ id: clients.id, lat: clients.addressLat, lng: clients.addressLng }).from(clients).where(inArray(clients.id, clientIds));
  const sites = facilityIds.length ? await tx.select({ id: facilities.id, lat: facilities.addressLat, lng: facilities.addressLng }).from(facilities).where(inArray(facilities.id, facilityIds)) : [];
  const whereIs = (r: Row): Point | null => {
    if (r.v.facilityId) {
      const f = sites.find((x) => x.id === r.v.facilityId);
      return f ? point(f.lat, f.lng) : null;
    }
    if (r.v.locationType !== "home") return null;
    const c = homes.find((x) => x.id === r.v.clientId);
    return c ? point(c.lat, c.lng) : null;
  };

  const drives: MyDrive[] = [];
  let from = person ? point(person.lat, person.lng) : null;
  for (const r of todays) {
    const to = whereIs(r);
    if (r.v.status === "scheduled" && from && to && r.start) {
      const road = await routing.roadMiles(from, to);
      if (road) drives.push({ visitId: r.v.id, miles: road.miles, minutes: road.minutes, estimated: road.estimated, leaveBy: leaveBy(r.start.slice(11, 16), road.minutes) });
    }
    from = to;
  }
  return drives;
}

/** Today's visits whose client's address changed after this person last checked in with that client. */
export async function newAddressFor(tx: Tx, me: string, todays: Row[]): Promise<string[]> {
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
 * counts them: authorized less used, never below 0.
 */
export async function unitsLeftFor(tx: Tx, todays: Row[]): Promise<MyUnitsLeft[]> {
  const toDo = todays.filter((r) => r.v.status === "scheduled" || (r.v.status === "in_progress" && !r.v.checkOutAt));
  const ids = [...new Set(toDo.map((r) => r.v.authorizationId))];
  if (!ids.length) return [];
  const auths = await tx
    .select({ id: authorizations.id, authorized: authorizations.unitsAuthorized, used: authorizations.unitsUsed, endDate: authorizations.endDate, unit: vendorServices.unit })
    .from(authorizations)
    .innerJoin(vendorServices, eq(vendorServices.id, authorizations.vendorServiceId))
    .where(inArray(authorizations.id, ids));
  const byId = new Map(auths.map((a) => [a.id, a]));
  return toDo.flatMap((r) => {
    const a = byId.get(r.v.authorizationId);
    return a ? [{ visitId: r.v.id, left: Math.max(0, a.authorized - a.used), unit: a.unit, endDate: a.endDate }] : [];
  });
}

/** Minutes of checked-in work this week, Monday to Sunday in the agency's time zone: visits and facility sessions. */
export async function weekMinutes(tx: Tx, me: string): Promise<number> {
  const monday = sql`(date_trunc('week', app.viewer_today())::timestamp at time zone app.viewer_zone())`;
  const worked = (inAt: typeof visits.checkInAt | typeof facilitySessions.checkInAt, outAt: typeof visits.checkOutAt | typeof facilitySessions.checkOutAt) =>
    sql<string>`coalesce(sum(extract(epoch from (least(coalesce(${outAt}, now()), ${monday} + interval '7 days') - ${inAt})) / 60), 0)`;
  const [v] = await tx
    .select({ m: worked(visits.checkInAt, visits.checkOutAt) })
    .from(visits)
    .where(and(eq(visits.staffId, me), sql`${visits.checkInAt} >= ${monday}`, sql`${visits.checkInAt} < ${monday} + interval '7 days'`, sql`${visits.status} <> 'cancelled'`));
  const [s] = await tx
    .select({ m: worked(facilitySessions.checkInAt, facilitySessions.checkOutAt) })
    .from(facilitySessions)
    .where(and(eq(facilitySessions.staffId, me), sql`${facilitySessions.checkInAt} >= ${monday}`, sql`${facilitySessions.checkInAt} < ${monday} + interval '7 days'`));
  return Math.max(0, Math.round(Number(v?.m ?? 0) + Number(s?.m ?? 0)));
}
