// Local development only: made-up facilities with made-up map points, standing
// in for the geocoder (VISIT-10). About one client in five belongs to one, and
// every seeded visit at a facility names that client's facility, or one of them.
import { and, eq, isNull, sql } from "drizzle-orm";
import type { Tx } from "../client.ts";
import { clients, facilities, facilityHours, facilitySessions, staff, visits } from "../schema.ts";
import { random } from "./random.ts";
import { pointNear, seededMeters } from "./visits.ts";

const PLACES = [
  { name: "Alder Court Home", type: "group_home", addressLine: "2140 Alder Ct", city: "Fresno", zip: "93705" },
  { name: "Cedar Grove Day Program", type: "day_program", addressLine: "815 Cedar Grove Ave", city: "Clovis", zip: "93612" },
  { name: "Willow Bend Residence", type: "group_home", addressLine: "47 Willow Bend Rd", city: "Fresno", zip: "93711" },
  { name: "Harbor Lane Supported Living", type: "supported_living", addressLine: "309 Harbor Ln", city: "Madera", zip: "93637" },
] as const;

/**
 * D-127: a day program is open on weekdays, 8 AM to 3 PM; a home is open all
 * the time and sets none. Once: an agency with any hours is left as it is.
 */
export async function seedFacilityHours(tx: Tx): Promise<number> {
  const [had] = await tx.select({ id: facilityHours.id }).from(facilityHours).limit(1);
  if (had) return 0;
  const programs = await tx.select({ id: facilities.id }).from(facilities).where(eq(facilities.type, "day_program"));
  const rows = programs.flatMap((p) => [1, 2, 3, 4, 5].map((weekday) => ({ facilityId: p.id, weekday, starts: "08:00", ends: "15:00" })));
  if (rows.length) await tx.insert(facilityHours).values(rows);
  return rows.length;
}

/** Returns how many facilities were made; an agency that has any is left as it is. */
export async function seedFacilities(tx: Tx, slug: string): Promise<number> {
  const [had] = await tx.select({ id: facilities.id }).from(facilities).limit(1);
  if (had) return 0;
  const r = random(`${slug}:facilities`);
  const made = await tx
    .insert(facilities)
    .values(
      PLACES.map((p) => ({
        ...p,
        addressLat: Number((36.6 + r.next() * 0.3).toFixed(6)),
        addressLng: Number((-119.95 + r.next() * 0.3).toFixed(6)),
        phone: `(559) 555-01${r.int(40, 99)}`,
      })),
    )
    .returning({ id: facilities.id, lat: facilities.addressLat, lng: facilities.addressLng });
  const ids = made.map((m) => m.id);
  const at = new Map(made.map((m) => [m.id, { lat: Number(m.lat), lng: Number(m.lng) }]));
  for (const c of await tx.select({ id: clients.id }).from(clients).where(isNull(clients.facilityId))) {
    if (r.next() < 0.2) await tx.update(clients).set({ facilityId: r.pick(ids) }).where(eq(clients.id, c.id));
  }
  // A visit at a facility is at the client's own, when they have one.
  // Its check-in and check-out land at that facility, as its location check says (VISIT-02, VISIT-10).
  const atFacility = await tx
    .select({ id: visits.id, own: clients.facilityId, submittedAt: visits.submittedAt, flags: visits.flags, checkedIn: visits.checkInLat, checkedOut: visits.checkOutLat })
    .from(visits)
    .innerJoin(clients, eq(clients.id, visits.clientId))
    .where(and(eq(visits.locationType, "facility"), isNull(visits.facilityId)));
  for (const v of atFacility) {
    const facilityId = v.own ?? r.pick(ids);
    const place = at.get(facilityId)!;
    const flag = v.flags.find((f) => f.code === "OUTSIDE_RADIUS") ?? null;
    const into = v.checkedIn !== null ? pointNear(r, place, seededMeters(r, flag)) : null;
    const out = v.checkedOut !== null ? pointNear(r, place, r.int(5, 60)) : null;
    await tx
      .update(visits)
      .set({
        facilityId,
        ...(v.submittedAt ? { serviceLogPlace: "facility" as const, serviceLogFacilityId: facilityId } : {}),
        ...(into ? { checkInLat: into.lat, checkInLng: into.lng } : {}),
        ...(out ? { checkOutLat: out.lat, checkOutLng: out.lng } : {}),
      })
      .where(eq(visits.id, v.id));
  }
  return ids.length;
}

const TOPICS = ["De-escalation basics", "Data sheets and ABC notes", "Crisis prevention refresher", "Reinforcement schedules"];
const at = (days: number, hourUtc: number, minutes = 0) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  d.setUTCHours(hourUtc, minutes, 0, 0);
  return d;
};

/**
 * VISIT-10: training sessions for facility staff, with no client. Each facility
 * gets one done a few weeks ago and one booked ahead; the first also has one
 * nobody checked in to, so the office has a session to fix (D-111). Returns how many.
 */
export async function seedFacilitySessions(tx: Tx, slug: string): Promise<number> {
  const [had] = await tx.select({ id: facilitySessions.id }).from(facilitySessions).limit(1);
  if (had) return 0;
  const r = random(`${slug}:facility-sessions`);
  const places = await tx.select({ id: facilities.id }).from(facilities).where(eq(facilities.active, true));
  const people = await tx.select({ id: staff.id }).from(staff).where(sql`${staff.active} and 'consultant' = any(${staff.roles})`);
  if (!places.length || !people.length) return 0;
  const rows = places.flatMap((p): (typeof facilitySessions.$inferInsert)[] => {
    const ago = -r.int(7, 30);
    const ahead = r.int(1, 14);
    const lasts = r.pick([60, 90, 120]);
    // 17:00 UTC is mid-morning on the West Coast.
    const start = at(ago, 17);
    const end = new Date(start.getTime() + lasts * 60_000);
    const checkIn = new Date(start.getTime() + r.int(-5, 10) * 60_000);
    const checkOut = new Date(checkIn.getTime() + (lasts + r.int(-10, 10)) * 60_000);
    const done = {
      facilityId: p.id,
      staffId: r.pick(people).id,
      service: "training" as const,
      topic: r.pick(TOPICS),
      scheduledStart: start,
      scheduledEnd: end,
      status: "done" as const,
      checkInAt: checkIn,
      checkOutAt: checkOut,
      verification: "verified" as const,
    };
    const next = at(ahead, 21);
    const booked = {
      facilityId: p.id,
      staffId: r.pick(people).id,
      service: r.pick(["training", "consulting"] as const),
      topic: r.pick(TOPICS),
      scheduledStart: next,
      scheduledEnd: new Date(next.getTime() + lasts * 60_000),
    };
    return [done, booked];
  });
  const missed = at(-4, 17);
  rows.push({
    facilityId: places[0]!.id,
    staffId: r.pick(people).id,
    service: "consulting",
    topic: r.pick(TOPICS),
    scheduledStart: missed,
    scheduledEnd: new Date(missed.getTime() + 60 * 60_000),
  });
  await tx.insert(facilitySessions).values(rows);
  return rows.length;
}
