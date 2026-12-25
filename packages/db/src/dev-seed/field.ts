// Local development only: the consultant the browser tests sign in as
// (FIELD_LOGIN) gets a day to look at in the consultant app, and the
// consultant the page review signs in as (REVIEW_LOGIN) gets its facility
// sessions, so the session screen can be reviewed (PLAT-08). A facility
// session today and a done one this past week, so a session page has data
// (VISIT-10), and a visit checked into and not yet ended, so the check-out
// screen opens without checking anyone in. Around it, a visit this morning and
// one this afternoon, so Today shows a whole day (VISIT-01). Each piece is added only when it is
// missing, so a seed run on a later day gives that day the same shape.
import { and, eq, isNotNull, isNull, sql } from "drizzle-orm";
import type { Tx } from "../client.ts";
import { authorizations, cards, clients, facilities, facilitySessions, staff, visits } from "../schema.ts";
import { FIELD_LOGIN } from "./names.ts";
import { random } from "./random.ts";
import { forConsultants } from "./supervisor-visits.ts";

/** The next whole hour today, inside the made-up working day (8 AM to 6 PM local), so a night seed run books nothing at night. */
const nextHour = sql<Date>`least(greatest(date_trunc('hour', now()) + interval '1 hour', (current_date + time '08:00')::timestamptz), (current_date + time '18:00')::timestamptz)`;
/** Whether it is the made-up working day now (8 AM to 6 PM local): a visit can be under way only then. */
const workingNow = sql<boolean>`localtime between time '08:00' and time '18:00'`;
/** A local time on a day counted from the agency's today, as an instant. */
const localAt = (days: number, time: string) => sql<Date>`((current_date + ${days}::int) + ${time}::time)::timestamptz`;

/** The visits around the one under way: one in the morning, one in the afternoon, at two clients. */
const DAY_SLOTS = [
  { from: "08:30", to: "10:00" },
  { from: "15:30", to: "16:30" },
];

/**
 * Gives one consultant a day in the consultant app. `name` defaults to the
 * browser tests' consultant; `visitNow` false leaves out the visit under way,
 * for a consultant whose visits the page review drives by hand; `fullDay` adds
 * a visit this morning (checked out, its note still to write, once its time has
 * passed) and one this afternoon. `place` picks
 * which facility, by name order, so two consultants are not at the same one.
 */
export async function seedFieldDay(tx: Tx, slug: string, name: string = FIELD_LOGIN, opts: { visitNow?: boolean; fullDay?: boolean; place?: number } = {}): Promise<number> {
  const { visitNow = true, fullDay = visitNow, place: first = 0 } = opts;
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

  // A visit going on now: checked in up to half an hour ago, at a client this consultant sees.
  // Only in working hours (VISIT-01): a seed run at night books no visit at midnight.
  const [now] = await tx.execute<{ working: boolean }>(sql`select ${workingNow} as working`);
  // An earlier day's visit under way ends when it was booked to, or the week's hours would count it day and night.
  await tx
    .update(visits)
    .set({ checkOutAt: sql`${visits.scheduledEnd}` })
    .where(and(eq(visits.staffId, me.id), eq(visits.status, "in_progress"), isNotNull(visits.checkInAt), isNull(visits.checkOutAt), sql`${visits.checkInAt} < current_date`, sql`${visits.scheduledEnd} > ${visits.checkInAt}`));
  const [open] = await tx
    .select({ id: visits.id })
    .from(visits)
    .where(and(eq(visits.staffId, me.id), isNotNull(visits.checkInAt), isNull(visits.checkOutAt), sql`${visits.checkInAt}::date = current_date`));
  // The visit under way fits between this person's other bookings (VISIT-01): it starts no earlier than
  // the one before it ends and ends no later than the next one starts. Too little room: no visit under way.
  const [slot] = visitNow && !open && now?.working
    ? await tx.execute<{ start: string; end: string; fits: boolean }>(sql`
        with mine as (
          select scheduled_start as s, scheduled_end as e from app.visits where staff_id = ${me.id} and status <> 'cancelled'
          union all
          select scheduled_start, scheduled_end from app.facility_sessions where staff_id = ${me.id} and status <> 'cancelled'),
        w as (
          select greatest(date_trunc('minute', now()) - interval '35 minutes', (select max(e) from mine where e <= now())) as start,
                 least(date_trunc('minute', now()) + interval '25 minutes', (select min(s) from mine where s >= now())) as "end")
        select w.start::text as start, w."end"::text as "end",
               w.start <= now() - interval '5 minutes' and w."end" >= now() + interval '5 minutes'
               and not exists (select 1 from mine where mine.s < w."end" and mine.e > w.start) as fits
        from w`)
    : [];
  if (slot?.fits) {
    const [auth] = await tx
      .select({ id: authorizations.id, clientId: authorizations.clientId, lat: clients.addressLat, lng: clients.addressLng })
      .from(authorizations)
      .innerJoin(clients, eq(clients.id, authorizations.clientId))
      .where(
        and(
          eq(clients.status, "active"),
          eq(authorizations.status, "active"),
          forConsultants,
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
        scheduledStart: sql`${slot.start}::timestamptz`,
        scheduledEnd: sql`${slot.end}::timestamptz`,
        locationType: "home",
        status: "in_progress",
        checkInAt: sql`${slot.start}::timestamptz + interval '1 minute'`,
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
  if (fullDay) made += await seedDayAround(tx, me.id, r);
  return made;
}

/** The morning and the afternoon visit. A slot another booking of the person or the client touches stays empty, so a second run adds nothing. */
async function seedDayAround(tx: Tx, me: string, r: ReturnType<typeof random>): Promise<number> {
  const theirs = await tx
    .select({ id: authorizations.id, clientId: authorizations.clientId, facilityId: clients.facilityId, lat: clients.addressLat, lng: clients.addressLng })
    .from(authorizations)
    .innerJoin(clients, eq(clients.id, authorizations.clientId))
    .where(
      and(
        eq(clients.status, "active"),
        eq(authorizations.status, "active"),
        forConsultants,
        sql`(exists (select 1 from app.visits v where v.authorization_id = ${authorizations.id} and v.staff_id = ${me})
          or exists (select 1 from app.client_team ct where ct.client_id = ${clients.id} and ct.staff_id = ${me}))`,
      ),
    )
    .orderBy(authorizations.number);
  // Not the client of the visit under way, which is the first; someone else when there is one.
  const others = [...new Map(theirs.map((a) => [a.clientId, a])).values()].slice(1);
  let made = 0;
  for (const [i, slot] of DAY_SLOTS.entries()) {
    const auth = others[i % Math.max(1, others.length)];
    if (!auth) break;
    const start = localAt(0, slot.from);
    const end = localAt(0, slot.to);
    const [is] = await tx.execute<{ over: boolean; ahead: boolean; taken: boolean }>(sql`
      select ${end} + interval '10 minutes' < now() as over, ${start} > now() as ahead,
        exists (select 1 from app.visits v where (v.staff_id = ${me} or v.client_id = ${auth.clientId}) and v.status <> 'cancelled' and v.scheduled_start < ${end} and v.scheduled_end > ${start})
        or exists (select 1 from app.facility_sessions s where s.staff_id = ${me} and s.status <> 'cancelled' and s.scheduled_start < ${end} and s.scheduled_end > ${start}) as taken`);
    if (!is || is.taken || !(is.over || is.ahead)) continue;
    const [card] = auth.facilityId ? [] : await tx.select({ id: cards.id }).from(cards).where(and(eq(cards.clientId, auth.clientId), isNull(cards.deactivatedAt)));
    // A visit at home is checked into with the client's card; without one this visit cannot have happened.
    if (is.over && !auth.facilityId && !card) continue;
    const here = { checkInLat: auth.lat, checkInLng: auth.lng, checkOutLat: auth.lat, checkOutLng: auth.lng };
    await tx.insert(visits).values({
      clientId: auth.clientId,
      staffId: me,
      authorizationId: auth.id,
      scheduledStart: start,
      scheduledEnd: end,
      locationType: auth.facilityId ? "facility" : "home",
      facilityId: auth.facilityId,
      ...(is.over
        ? { status: "in_progress" as const, ...here, checkInAt: sql`${start} - interval '3 minutes'`, checkInAccuracyM: r.int(4, 20), checkInMethod: card ? ("qr" as const) : ("site" as const), checkInCardId: card?.id ?? null, checkOutAt: sql`${end} + interval '2 minutes'`, checkOutAccuracyM: r.int(4, 20), verification: "verified" as const }
        : { status: "scheduled" as const }),
    });
    made++;
  }
  return made;
}
