// Local development only: a card for every client, and visits from the start
// of the month two months back to a week ahead (billing needs whole months), so the visits, approvals and today screens have real
// shapes to show: most visits verified, some flagged for a named reason, a few
// cancelled, one late today. Deterministic per agency.
import { and, eq, inArray, ne, sql } from "drizzle-orm";
import type { VisitFlag } from "@tendline/contracts";
import { metersBetween, minutesBetween, unitsFor } from "@tendline/domain";
import type { Tx } from "../client.ts";
import { authorizations, cards, clients, staff, vendorServices, visits } from "../schema.ts";
import { communityPlace, servicesPerformed } from "./log-words.ts";
import { random, type Random } from "./random.ts";

const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const DAYS_AHEAD = 7;
/** Visit start times, in minutes after local midnight. */
export const SLOTS = [8 * 60 + 30, 10 * 60 + 30, 13 * 60, 15 * 60 + 30, 17 * 60 + 30];
const CANCEL_REASONS = ["Family cancelled the visit", "Client was sick", "Consultant was sick", "Moved to another day"];
/** Why a seeded check-in was manual: a code, and sometimes the consultant's own words. */
const MANUAL_WHY = [
  ["card_missing", "Binder not at the home"],
  ["code_unreadable", "Code page torn"],
  ["card_missing", "Visit held at school, the binder is at home"],
  ["camera_broken", null],
] as const;

type Insert = typeof visits.$inferInsert;

/**
 * A made-up point `meters` from `from` in a random direction (VISIT-02). A
 * seeded check-in lands where its location check says it did: near the place,
 * or as far out as its OUTSIDE_RADIUS flag says.
 */
export function pointNear(r: Random, from: { lat: number; lng: number }, meters: number): { lat: number; lng: number } {
  const bearing = r.next() * 2 * Math.PI;
  const lat = from.lat + (meters * Math.cos(bearing)) / 111_320;
  const lng = from.lng + (meters * Math.sin(bearing)) / (111_320 * Math.cos((from.lat * Math.PI) / 180));
  return { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
}

/** How far from the place a seeded check-in is: inside the radius, unless it was flagged outside it. */
export const seededMeters = (r: Random, flag: VisitFlag | null) => (flag?.code === "OUTSIDE_RADIUS" ? flag.meters! : r.int(5, 60));

function token(r: Random) {
  return Array.from({ length: 26 }, () => BASE32[r.int(0, 31)]).join("");
}

/** A flag for a visit that did not pass every check, with the numbers that explain it. */
function flagFor(r: Random, minutes: number): VisitFlag {
  return r.weighted<VisitFlag>([
    [{ code: "OUTSIDE_RADIUS", meters: r.int(18, 60) * 10, radiusMeters: 150 }, 30],
    [{ code: "MANUAL_CHECKIN" }, 20],
    [{ code: "DURATION_UNUSUAL", minutes: minutes + r.int(60, 150), usualMinutes: [60, 120] }, 18],
    [{ code: "OFF_SCHEDULE", minutes: r.int(65, 110) }, 14],
    [{ code: "LOW_GPS_ACCURACY", accuracyMeters: r.int(12, 30) * 10 }, 10],
    [{ code: "UNITS_EXCEEDED", units: r.int(1, 3) }, 8],
  ]);
}

export async function seedVisits(tx: Tx, slug: string): Promise<number> {
  const existing = await tx.select({ id: visits.id }).from(visits).limit(1);
  if (existing.length) return 0;
  const r = random(`${slug}:visits`);
  const prefix = slug.replace(/[^a-z]/gi, "").slice(0, 2).toUpperCase().padEnd(2, "X");

  // Cards: one active card per client; a discharged client's card is deactivated.
  const everyone = await tx.select({ id: clients.id, status: clients.status }).from(clients);
  const codes = new Set<string>();
  const cardOf = new Map<string, string>();
  for (const c of everyone) {
    let code = `${prefix}-${Array.from({ length: 4 }, () => BASE32[r.int(0, 31)]).join("")}`;
    while (codes.has(code)) code = `${prefix}-${Array.from({ length: 4 }, () => BASE32[r.int(0, 31)]).join("")}`;
    codes.add(code);
    const discharged = c.status === "discharged";
    const [card] = await tx
      .insert(cards)
      .values({
        clientId: c.id,
        token: token(r),
        shortCode: code,
        // Issued when the client started, so the first scans come after it.
        issuedAt: new Date(Date.now() - r.int(200, 700) * 86_400_000),
        ...(discharged ? { deactivatedAt: new Date(), deactivatedReason: "discharged" as const } : {}),
      })
      .returning({ id: cards.id });
    cardOf.set(c.id, card!.id);
  }

  // Who does visits, and the open authorizations of active clients.
  const people = (await tx.select().from(staff).where(eq(staff.active, true))).filter((s) => s.roles.includes("consultant"));
  if (!people.length) return 0;
  const open = await tx
    .select({ auth: authorizations, unit: vendorServices.unit, name: vendorServices.name })
    .from(authorizations)
    .innerJoin(clients, eq(clients.id, authorizations.clientId))
    .innerJoin(vendorServices, eq(vendorServices.id, authorizations.vendorServiceId))
    .where(and(eq(clients.status, "active"), ne(authorizations.status, "ended")));
  if (!open.length) return 0;
  // Where each client lives, so a check-in lands near the visit's place (VISIT-02).
  const homes = new Map(
    (await tx.select({ id: clients.id, lat: sql<number | null>`${clients.addressLat}::float8`, lng: sql<number | null>`${clients.addressLng}::float8` }).from(clients))
      .filter((c) => c.lat !== null && c.lng !== null)
      .map((c) => [c.id, { lat: c.lat!, lng: c.lng! }]),
  );

  // Each authorization has one consultant and a weekly rhythm: crisis visits once or twice, FBS twice.
  const plan = open.map((o) => ({
    ...o,
    consultant: r.pick(people),
    weekdays: /crisis/i.test(o.name) ? (r.next() < 0.5 ? [r.int(1, 5)] : [1, 4]) : [r.int(1, 2), r.int(3, 5)],
    minutes: /crisis/i.test(o.name) ? r.pick([60, 90, 120]) : r.pick([60, 75, 90]),
  }));

  // Local noon of each day as an instant: visits run after 3 AM, so this is right on clock-change days too.
  const days = await tx.execute<{ day: string; noon: string; dow: number }>(sql`
    select d::date::text as day,
           extract(epoch from (d::date + time '12:00')::timestamp::timestamptz)::bigint::text as noon,
           extract(isodow from d)::int as dow
    from generate_series(date_trunc('month', current_date) - interval '2 months', current_date + ${DAYS_AHEAD}::int, interval '1 day') d`);
  const instant = (noonEpoch: string, minutes: number) => new Date((Number(noonEpoch) + (minutes - 12 * 60) * 60) * 1000);
  const now = new Date();
  const [day0] = await tx.execute<{ today: string }>(sql`select current_date::text as today`);
  const today = day0!.today;
  const lateToday = { left: 1 };

  const rows: Insert[] = [];
  for (const d of days) {
    if (d.dow > 5) continue;
    const taken = new Map<string, number>();
    /** When each consultant's visit before ends: a long one that started late runs past the next start time. */
    const busyUntil = new Map<string, number>();
    for (const p of plan) {
      if (!p.weekdays.includes(d.dow)) continue;
      if (d.day < p.auth.startDate || d.day > p.auth.endDate) continue;
      const slotIndex = taken.get(p.consultant.id) ?? 0;
      if (slotIndex >= SLOTS.length) continue;
      taken.set(p.consultant.id, slotIndex + 1);

      const startMin = Math.max(SLOTS[slotIndex]! + r.pick([0, 0, 15, 30]), busyUntil.get(p.consultant.id) ?? 0);
      busyUntil.set(p.consultant.id, startMin + p.minutes);
      const start = instant(d.noon, startMin);
      const end = instant(d.noon, startMin + p.minutes);
      const base: Insert = {
        clientId: p.auth.clientId,
        staffId: p.consultant.id,
        authorizationId: p.auth.id,
        scheduledStart: start,
        scheduledEnd: end,
        locationType: r.weighted([["home", 70], ["community", 20], ["facility", 10]] as const),
      };

      // Not started yet: booked.
      if (start.getTime() > now.getTime()) {
        rows.push(base);
        continue;
      }
      if (r.next() < 0.05) {
        rows.push({ ...base, status: "cancelled", cancelReason: r.pick(CANCEL_REASONS) });
        continue;
      }
      // One visit today that nobody checked into.
      if (d.day === today && lateToday.left > 0 && now.getTime() - start.getTime() > 20 * 60_000) {
        lateToday.left--;
        rows.push(base);
        continue;
      }

      const flagged = r.next() < 0.2;
      const flag = flagged ? flagFor(r, p.minutes) : null;
      const manual = flag?.code === "MANUAL_CHECKIN";
      const late = flag?.code === "OFF_SCHEDULE" ? flag.minutes! : r.int(-6, 12);
      const checkIn = new Date(start.getTime() + late * 60_000);
      // Late, and not there yet: still booked.
      if (checkIn.getTime() > now.getTime()) {
        rows.push(base);
        continue;
      }
      const length = flag?.code === "DURATION_UNUSUAL" ? flag.minutes! : p.minutes + r.int(-12, 10);
      const checkOut = new Date(checkIn.getTime() + length * 60_000);
      const ongoing = checkOut.getTime() > now.getTime();
      const units = ongoing ? null : unitsFor(minutesBetween(checkIn, checkOut), p.unit);
      const ageDays = (now.getTime() - start.getTime()) / 86_400_000;
      // Checked out in the last day and not submitted yet: still in progress (VISIT-09, D-128).
      const toSubmit = !ongoing && now.getTime() - checkOut.getTime() < 26 * 3_600_000 && r.next() < 0.6;
      const status: Insert["status"] = ongoing || toSubmit
        ? "in_progress"
        : !flagged
          ? "approved"
          : ageDays < 7
            ? "submitted"
            : ageDays < 25
              ? r.weighted([["approved", 75], ["sent_back", 10], ["submitted", 15]] as const)
              : r.weighted([["approved", 94], ["sent_back", 2], ["submitted", 4]] as const);
      const card = manual ? null : cardOf.get(p.auth.clientId)!;
      const why = manual ? r.pick(MANUAL_WHY) : null;
      // Home and community visits check in near the client's address; a facility visit is moved
      // to its facility when facilities are seeded (seedFacilities).
      const home = homes.get(p.auth.clientId);
      const box = () => ({ lat: 36.6 + r.next() * 0.3, lng: -119.95 + r.next() * 0.3 });
      const inPoint = home ? pointNear(r, home, seededMeters(r, flag)) : box();
      const outPoint = home ? pointNear(r, home, r.int(5, 60)) : box();
      rows.push({
        ...base,
        status,
        checkInAt: checkIn,
        checkInLat: Number(inPoint.lat.toFixed(6)),
        checkInLng: Number(inPoint.lng.toFixed(6)),
        checkInAccuracyM: flag?.code === "LOW_GPS_ACCURACY" ? flag.accuracyMeters! : r.int(4, 35),
        checkInCardId: card,
        checkInMethod: manual ? "manual" : "qr",
        manualReasonCode: why?.[0] ?? null,
        manualReason: why?.[1] ?? null,
        ...(ongoing
          ? {}
          : {
              checkOutAt: checkOut,
              checkOutLat: Number(outPoint.lat.toFixed(6)),
              checkOutLng: Number(outPoint.lng.toFixed(6)),
              checkOutAccuracyM: r.int(4, 35),
              checkOutCardId: card,
            }),
        // D-128: the service log was submitted a little after check-out.
        ...(status === "in_progress"
          ? {}
          : {
              submittedAt: new Date(checkOut.getTime() + r.int(5, 40) * 60_000),
              submittedBy: p.consultant.id,
              // VISIT-26: a facility visit gets its facility when facilities are seeded.
              serviceLogPlace: base.locationType === "home" ? "on_site" : base.locationType === "community" ? "community_outing" : null,
              ...(base.locationType === "community" ? { serviceLogPlaceDetail: communityPlace(rows.length) } : {}),
              servicesPerformed: servicesPerformed(rows.length),
            }),
        deviceId: `dev-${p.consultant.id.slice(0, 8)}`,
        offline: r.next() < 0.08,
        verification: flagged ? "flagged" : "verified",
        flags: flag ? [flag] : [],
        units,
      });
    }
  }

  for (let i = 0; i < rows.length; i += 200) await tx.insert(visits).values(rows.slice(i, i + 200));
  // Keep the client list's units in step with the approved visits just added.
  const approved = rows.filter((v) => v.status === "approved" && v.units);
  const byAuth = new Map<string, number>();
  for (const v of approved) byAuth.set(v.authorizationId, (byAuth.get(v.authorizationId) ?? 0) + Number(v.units));
  if (byAuth.size) {
    const auths = await tx.select().from(authorizations).where(inArray(authorizations.id, [...byAuth.keys()]));
    for (const a of auths) {
      await tx
        .update(authorizations)
        .set({ unitsUsed: Math.min(a.unitsAuthorized, a.unitsUsed + byAuth.get(a.id)!) })
        .where(eq(authorizations.id, a.id));
    }
  }
  return rows.length;
}

/** VISIT-01: the made-up day runs from 7:30 AM to 7 PM local; nothing starts outside it. */
export const DAY_OPENS = "07:30";
export const DAY_CLOSES = "19:00";

/**
 * Local development only, every seed run: puts the synthetic visits right where
 * an earlier seed left them wrong, so dev agrees without a wipe.
 * - A visit that starts outside the made-up day (DAY_OPENS to DAY_CLOSES) moves
 *   to 10 AM. Only a seed run at night made one.
 * - A booked visit on an earlier day nobody checked into is missed (D-55).
 * - A check-in or check-out point lands where the visit's checks say: near its
 *   place, or as far out as its OUTSIDE_RADIUS flag (VISIT-02).
 * - A visit's place is the place its clinical note gives (VISIT-07).
 * Returns how many rows it changed.
 */
export async function repairVisits(tx: Tx, slug: string): Promise<number> {
  const r = random(`${slug}:visits-repair`);
  let changed = 0;

  // Off hours: the visit moves to 10 AM the same day, its check-in and check-out with it. One that would then
  // have checked in later than now goes back to booked. The seed's role may change visits but not delete them.
  const moved = await tx.execute<{ id: string }>(sql`
    update app.visits v
    set scheduled_start = v.scheduled_start + m.shift,
        scheduled_end = v.scheduled_end + m.shift,
        check_in_at = case when v.check_in_at + m.shift > now() then null else v.check_in_at + m.shift end,
        check_out_at = case when v.check_in_at + m.shift > now() then null else v.check_out_at + m.shift end
    from (select id, (scheduled_start::date + time '10:00')::timestamptz - scheduled_start as shift from app.visits
          where invoice_line_id is null and (scheduled_start::time < ${DAY_OPENS}::time or scheduled_start::time >= ${DAY_CLOSES}::time)) m
    where v.id = m.id
    returning v.id`);
  await tx.execute(sql`
    update app.visits set status = 'scheduled', check_in_lat = null, check_in_lng = null, check_in_accuracy_m = null,
      check_in_card_id = null, check_in_method = null, verification = null, flags = '[]'::jsonb
    where check_in_at is null and check_in_lat is not null and status = 'in_progress'`);
  changed += moved.length;

  // D-55: due on an earlier day, never checked into: missed, with a made-up reason.
  const due = await tx.execute<{ id: string }>(sql`select id from app.visits where status = 'scheduled' and check_in_at is null and scheduled_start::date < current_date order by id`);
  const why = MISSED_REASONS_SEEDED;
  for (const v of due) {
    const [reason, note] = r.pick(why);
    await tx.update(visits).set({ status: "missed", missedReason: reason, missedNote: note }).where(eq(visits.id, v.id));
  }
  changed += due.length;

  // VISIT-07: the visit's place is the one its note gives. A signed note never changes, so the visit follows it:
  // a note at home makes a home visit, one in the community or at school a community visit. Facility visits stay.
  const placed = await tx.execute<{ id: string }>(sql`
    update app.visits v
    set location_type = case lower(n.answers->>'location') when 'home' then 'home' else 'community' end
    from app.individual_notes n
    where n.visit_id = v.id and v.facility_id is null
      and lower(n.answers->>'location') in ('home', 'community', 'school')
      and v.location_type <> case lower(n.answers->>'location') when 'home' then 'home' else 'community' end
    returning v.id`);
  changed += placed.length;

  // VISIT-02: points where the checks say.
  const rows = await tx.execute<{
    id: string;
    flags: VisitFlag[];
    in_lat: number | null; in_lng: number | null; out_lat: number | null; out_lng: number | null;
    lat: number | null; lng: number | null; radius: number; accuracy: number;
  }>(sql`
    select v.id, v.flags,
           v.check_in_lat::float8 as in_lat, v.check_in_lng::float8 as in_lng,
           v.check_out_lat::float8 as out_lat, v.check_out_lng::float8 as out_lng,
           coalesce(f.address_lat, c.address_lat)::float8 as lat, coalesce(f.address_lng, c.address_lng)::float8 as lng,
           coalesce(f.address_radius_m, c.address_radius_m, 150) as radius, coalesce(v.check_in_accuracy_m, 0) as accuracy
    from app.visits v
    join app.clients c on c.id = v.client_id
    left join app.facilities f on f.id = v.facility_id
    where v.check_in_lat is not null or v.check_out_lat is not null`);
  const moves: { id: string; in_lat: number | null; in_lng: number | null; out_lat: number | null; out_lng: number | null }[] = [];
  for (const v of rows) {
    if (v.lat === null || v.lng === null) continue;
    const place = { lat: v.lat, lng: v.lng };
    const flag = v.flags.find((f) => f.code === "OUTSIDE_RADIUS") ?? null;
    const into = v.in_lat !== null && v.in_lng !== null ? { lat: v.in_lat, lng: v.in_lng } : null;
    const out = v.out_lat !== null && v.out_lng !== null ? { lat: v.out_lat, lng: v.out_lng } : null;
    const inside = (p: { lat: number; lng: number }) => metersBetween(p, place) - v.accuracy <= v.radius;
    const inWrong = into && (flag ? Math.abs(metersBetween(into, place) - flag.meters!) > 25 : !inside(into));
    const outWrong = out && metersBetween(out, place) > v.radius;
    if (!inWrong && !outWrong) continue;
    const newIn = inWrong ? pointNear(r, place, seededMeters(r, flag)) : into;
    const newOut = outWrong ? pointNear(r, place, r.int(5, 60)) : out;
    moves.push({ id: v.id, in_lat: newIn?.lat ?? null, in_lng: newIn?.lng ?? null, out_lat: newOut?.lat ?? null, out_lng: newOut?.lng ?? null });
  }
  for (let i = 0; i < moves.length; i += 500) {
    await tx.execute(sql`
      update app.visits v set check_in_lat = m.in_lat, check_in_lng = m.in_lng, check_out_lat = m.out_lat, check_out_lng = m.out_lng
      from jsonb_to_recordset(${JSON.stringify(moves.slice(i, i + 500))}::jsonb) as m(id uuid, in_lat float8, in_lng float8, out_lat float8, out_lng float8)
      where v.id = m.id`);
  }
  changed += moves.length;

  return changed;
}

/** D-55: why a made-up visit was missed. */
const MISSED_REASONS_SEEDED = [
  ["not_home", "Nobody answered the door."],
  ["client_ill", null],
  ["late_cancel", "Family called after the consultant left."],
  ["staff_unable", null],
] as const;
