// Local development only: the consultant the browser tests sign in as
// (FIELD_LOGIN) gets a day to look at in the consultant app, and the
// consultant the page review signs in as (REVIEW_LOGIN) gets its facility
// sessions, so the session screen can be reviewed (PLAT-08). A facility
// session today and a done one this past week, so a session page has data
// (VISIT-10), and a visit checked into and not yet ended, so the check-out
// screen opens without checking anyone in. Each piece is added only when it is
// missing, so a seed run on a later day gives that day the same shape.
import { and, eq, isNotNull, isNull, sql } from "drizzle-orm";
import type { Tx } from "../client.ts";
import { authorizations, cards, clients, facilities, facilitySessions, staff, visits } from "../schema.ts";
import { FIELD_LOGIN } from "./names.ts";
import { random } from "./random.ts";

/** The next whole hour today, inside the made-up working day (8 AM to 6 PM local), so a night seed run books nothing at night. */
const nextHour = sql<Date>`least(greatest(date_trunc('hour', now()) + interval '1 hour', (current_date + time '08:00')::timestamptz), (current_date + time '18:00')::timestamptz)`;
/** Whether it is the made-up working day now (8 AM to 6 PM local): a visit can be under way only then. */
const workingNow = sql<boolean>`localtime between time '08:00' and time '18:00'`;
/** A local time on a day counted from the agency's today, as an instant. */
const localAt = (days: number, time: string) => sql<Date>`((current_date + ${days}::int) + ${time}::time)::timestamptz`;

/**
 * Gives one consultant a day in the consultant app. `name` defaults to the
 * browser tests' consultant; `visitNow` false leaves out the visit under way,
 * for a consultant whose visits the page review drives by hand. `place` picks
 * which facility, by name order, so two consultants are not at the same one.
 */
export async function seedFieldDay(tx: Tx, slug: string, name: string = FIELD_LOGIN, opts: { visitNow?: boolean; place?: number } = {}): Promise<number> {
  const { visitNow = true, place: first = 0 } = opts;
  const [me] = await tx.select({ id: staff.id }).from(staff).where(and(eq(staff.name, name), eq(staff.active, true)));
  if (!me) return 0;
  const r = random(name === FIELD_LOGIN ? `${slug}:field-day` : `${slug}:field-day:${name}`);
  const places = await tx.select({ id: facilities.id, lat: facilities.addressLat, lng: facilities.addressLng }).from(facilities).where(eq(facilities.active, true)).orderBy(facilities.name);
  let made = 0;

  if (places.length) {
    const [today] = await tx
      .select({ id: facilitySessions.id })
      .from(facilitySessions)
      .where(and(eq(facilitySessions.staffId, me.id), sql`${facilitySessions.scheduledStart}::date = current_date`, sql`${facilitySessions.status} <> 'cancelled'`));
    if (!today) {
      const place = places[first % places.length]!;
      await tx.insert(facilitySessions).values({
        facilityId: place.id,
        staffId: me.id,
        service: "training",
        topic: "Data sheets and ABC notes",
        // Next hour, so it is still ahead when the seed runs; no later than 9 PM.
        scheduledStart: nextHour,
        scheduledEnd: sql<Date>`${nextHour} + interval '90 minutes'`,
      });
      made++;
    }
    const [lately] = await tx
      .select({ id: facilitySessions.id })
      .from(facilitySessions)
      .where(and(eq(facilitySessions.staffId, me.id), eq(facilitySessions.status, "done"), sql`${facilitySessions.scheduledStart} >= current_date - 7`));
    if (!lately) {
      const place = places[(first + 1) % places.length]!;
      const ago = -r.int(2, 6);
      await tx.insert(facilitySessions).values({
        facilityId: place.id,
        staffId: me.id,
        service: "consulting",
        topic: "Reinforcement schedules",
        scheduledStart: localAt(ago, "10:00"),
        scheduledEnd: localAt(ago, "11:30"),
        status: "done",
        checkInAt: localAt(ago, "09:56"),
        checkInLat: place.lat,
        checkInLng: place.lng,
        checkInAccuracyM: r.int(5, 20),
        checkOutAt: localAt(ago, "11:34"),
        checkOutLat: place.lat,
        checkOutLng: place.lng,
        checkOutAccuracyM: r.int(5, 20),
        verification: "verified",
      });
      made++;
    }
  }

  // A visit going on now: checked in a little over half an hour ago, at a client this consultant sees.
  // Only in working hours (VISIT-01): a seed run at night books no visit at midnight.
  const [now] = await tx.execute<{ working: boolean }>(sql`select ${workingNow} as working`);
  const [open] = await tx
    .select({ id: visits.id })
    .from(visits)
    .where(and(eq(visits.staffId, me.id), isNotNull(visits.checkInAt), isNull(visits.checkOutAt), sql`${visits.checkInAt}::date = current_date`));
  if (visitNow && !open && now?.working) {
    const [auth] = await tx
      .select({ id: authorizations.id, clientId: authorizations.clientId, lat: clients.addressLat, lng: clients.addressLng })
      .from(authorizations)
      .innerJoin(clients, eq(clients.id, authorizations.clientId))
      .where(
        and(
          eq(clients.status, "active"),
          eq(authorizations.status, "active"),
          sql`exists (select 1 from app.visits v where v.authorization_id = ${authorizations.id} and v.staff_id = ${me.id})`,
        ),
      )
      .orderBy(authorizations.number)
      .limit(1);
    const [card] = auth ? await tx.select({ id: cards.id }).from(cards).where(and(eq(cards.clientId, auth.clientId), isNull(cards.deactivatedAt))) : [];
    if (auth) {
      await tx.insert(visits).values({
        clientId: auth.clientId,
        staffId: me.id,
        authorizationId: auth.id,
        scheduledStart: sql`date_trunc('minute', now()) - interval '35 minutes'`,
        scheduledEnd: sql`date_trunc('minute', now()) + interval '25 minutes'`,
        locationType: "home",
        status: "in_progress",
        checkInAt: sql`now() - interval '34 minutes'`,
        checkInLat: auth.lat,
        checkInLng: auth.lng,
        checkInAccuracyM: r.int(4, 20),
        checkInCardId: card?.id ?? null,
        checkInMethod: "qr",
        deviceId: `dev-${me.id.slice(0, 8)}`,
        verification: "verified",
      });
      made++;
    }
  }
  return made;
}
