// VISIT-10: training or consulting at a facility for its staff. No client, so
// no card, no note and no authorization. The office books it like a visit; the
// consultant checks in and out on the phone, and the location is checked
// against the facility's address. A done session is billed to the facility's
// private-pay customer (BILL-07) by the hours from check-in to check-out.
import { Hono, type Context } from "hono";
import { and, asc, eq, isNotNull, ne, sql, type SQL } from "drizzle-orm";
import { auditEvents, facilities, facilitySessions, privateInvoiceLines, staff, timeEntries, visits, withTenant, type Db, type Tx } from "@tendline/db";
import { BOOKABLE_ROLES, type AgencyRules, type FacilitySession, type FacilitySessionList, type MySession, type SessionToBill } from "@tendline/contracts";
import { checkInFlags, checkOutFlags, minutesBetween, type AddressPoint, type CheckLimits } from "@tendline/domain";
import type { RoutingAdapter } from "@tendline/adapter-routing";
import { audit } from "./audit.ts";
import { claimMiles, recordTrip, tripOf } from "./trips.ts";
import { costsLockOf } from "./visit-costs.ts";
import { agencyRules, holidayRule } from "./holidays.ts";
import { type Env, fail, UUID, zoneOf } from "./http.ts";
import { Invalid, NeedsOk, parseCheckOut, parseSession, parseSessionHeld, type SessionChanges } from "./parse.ts";
import { facilityWarning } from "./availability.ts";
import { credentialWarning } from "./staff.ts";
import { at, dayOf, dayStart, local, minutesApart, split, viewerToday, viewerTodayStart } from "./time.ts";

const shortDay = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });

/** The invoice that bills a session. A line on a void invoice does not count, so the session can be billed again. */
const billedBy = sql<{ id: string; number: string | null } | null>`(
  select json_build_object('id', i.id, 'number', i.number)
  from app.private_invoice_lines l join app.private_invoices i on i.id = l.invoice_id
  where l.id = ${facilitySessions.invoiceLineId} and i.status <> 'void')`;

/** D-111: its day has passed with no check-in, or no check-out. A phone checks in on the day itself only, so the office finishes it. */
export const sessionOverdue = sql<boolean>`(${facilitySessions.status} in ('scheduled', 'in_progress') and ${facilitySessions.scheduledStart} < ${viewerTodayStart})`;

/** Done sessions on no live invoice. */
export const sessionUnbilled = sql<boolean>`(${facilitySessions.status} = 'done' and ${billedBy} is null)`;

function sessionQuery(tx: Tx) {
  return tx
    .select({
      s: facilitySessions,
      facilityName: facilities.name,
      mapped: sql<boolean>`${facilities.addressLat} is not null`,
      staffName: staff.name,
      start: local(facilitySessions.scheduledStart),
      end: local(facilitySessions.scheduledEnd),
      checkIn: local(facilitySessions.checkInAt),
      checkOut: local(facilitySessions.checkOutAt),
      minutes: minutesApart(facilitySessions.checkInAt, facilitySessions.checkOutAt),
      invoice: billedBy,
      overdue: sessionOverdue,
      heldOn: dayOf(facilitySessions.heldAt),
      heldBy: sql<string | null>`(select h.name from app.staff h where h.id = ${facilitySessions.heldBy})`,
    })
    .from(facilitySessions)
    .innerJoin(facilities, eq(facilities.id, facilitySessions.facilityId))
    .innerJoin(staff, eq(staff.id, facilitySessions.staffId));
}
type Row = Awaited<ReturnType<ReturnType<typeof sessionQuery>["where"]>>[number];

function out(r: Row): FacilitySession {
  return {
    id: r.s.id,
    facility: { id: r.s.facilityId, name: r.facilityName, mapped: r.mapped },
    staff: { id: r.s.staffId, name: r.staffName },
    service: r.s.service,
    topic: r.s.topic,
    status: r.s.status,
    scheduledStart: split(r.start)!,
    scheduledEnd: split(r.end)!,
    checkIn: split(r.checkIn),
    checkOut: split(r.checkOut),
    minutes: r.minutes,
    verification: r.s.verification,
    flags: r.s.flags,
    cancelReason: r.s.cancelReason,
    invoice: r.invoice,
    overdue: r.overdue,
    held: r.s.heldNote && r.heldOn ? { by: r.heldBy, day: r.heldOn, note: r.s.heldNote } : null,
  };
}

export async function sessionsWhere(tx: Tx, where: SQL | undefined): Promise<FacilitySession[]> {
  const rows = await sessionQuery(tx).where(where).orderBy(asc(facilitySessions.scheduledStart));
  return rows.map(out);
}

async function oneSession(tx: Tx, id: string): Promise<FacilitySession | null> {
  const [row] = await sessionQuery(tx).where(eq(facilitySessions.id, id));
  return row ? out(row) : null;
}

/** A person's sessions on one of their days, not cancelled: for the consultant app's Today. */
export function sessionsOnDay(tx: Tx, staffId: string, day: string) {
  return sessionsWhere(
    tx,
    and(
      eq(facilitySessions.staffId, staffId),
      ne(facilitySessions.status, "cancelled"),
      sql`${facilitySessions.scheduledStart} >= ${dayStart(day)}`,
      sql`${facilitySessions.scheduledStart} < ${dayStart(day, 1)}`,
    ),
  );
}

/**
 * The person's other booking that overlaps a time, a visit or a session, as
 * words for the office. Used by visit booking too, so neither double-books.
 */
export async function clashFor(tx: Tx, staffId: string, from: SQL, to: SQL, self?: { visit?: string | undefined; session?: string | undefined; /** Visits with this individual do not count (D-170). */ notClient?: string | undefined }): Promise<string | null> {
  const [visit] = await tx
    .select({ start: local(visits.scheduledStart), end: local(visits.scheduledEnd) })
    .from(visits)
    .where(
      and(
        eq(visits.staffId, staffId),
        ne(visits.status, "cancelled"),
        sql`${visits.scheduledStart} < ${to}`,
        sql`${visits.scheduledEnd} > ${from}`,
        self?.visit ? ne(visits.id, self.visit) : undefined,
        self?.notClient ? ne(visits.clientId, self.notClient) : undefined,
      ),
    )
    .limit(1);
  if (visit) return `a visit from ${visit.start!.slice(11)} to ${visit.end!.slice(11)}`;
  const [session] = await tx
    .select({ start: local(facilitySessions.scheduledStart), end: local(facilitySessions.scheduledEnd), place: facilities.name })
    .from(facilitySessions)
    .innerJoin(facilities, eq(facilities.id, facilitySessions.facilityId))
    .where(
      and(
        eq(facilitySessions.staffId, staffId),
        ne(facilitySessions.status, "cancelled"),
        sql`${facilitySessions.scheduledStart} < ${to}`,
        sql`${facilitySessions.scheduledEnd} > ${from}`,
        self?.session ? ne(facilitySessions.id, self.session) : undefined,
      ),
    )
    .limit(1);
  if (session) return `a session at ${session.place} from ${session.start!.slice(11)} to ${session.end!.slice(11)}`;
  // TIME-02: time the person logged outside visits holds its stretch too.
  const [logged] = await tx
    .select({ start: local(timeEntries.startsAt), end: local(timeEntries.endsAt) })
    .from(timeEntries)
    .where(and(eq(timeEntries.staffId, staffId), sql`${timeEntries.startsAt} < ${to}`, sql`${timeEntries.endsAt} > ${from}`))
    .limit(1);
  return logged ? `other work logged from ${logged.start!.slice(11)} to ${logged.end!.slice(11)}` : null;
}

/**
 * Every rule a booking meets. STAFF-04: an expired credential, and PLAT-07: a
 * holiday (a session is never a crisis visit), and D-127: a facility closed then, throw NeedsOk until acknowledged.
 */
async function checkBooking(tx: Tx, v: Required<Pick<SessionChanges, "facilityId" | "staffId" | "day" | "start" | "end">> & { acknowledge?: boolean | undefined }, self?: string) {
  const [when] = await tx.execute<{ today: string; day: string }>(sql`select ${viewerToday} as today, (${at(v.day, v.start)})::date::text as day`);
  if (v.day < when!.today) throw new Invalid("Choose today or a later date");
  const [place] = await tx.select({ active: facilities.active }).from(facilities).where(eq(facilities.id, v.facilityId));
  if (!place) throw new Invalid("Choose the facility");
  if (!place.active) throw new Invalid("That facility is inactive. Make it active on Settings > Facilities first");
  const [person] = await tx.select().from(staff).where(eq(staff.id, v.staffId));
  if (!person || !person.active) throw new Invalid("Choose an active staff member");
  if (!person.roles.some((role) => (BOOKABLE_ROLES as readonly string[]).includes(role))) {
    throw new Invalid(`${person.name} is not a consultant or BCBA, so cannot be booked for sessions`);
  }
  const clash = await clashFor(tx, v.staffId, at(v.day, v.start), at(v.day, v.end), { session: self });
  if (clash) throw new Invalid(`${person.name} already has ${clash} that day`);
  // D-127: a facility that is closed then asks first.
  const said = [await credentialWarning(tx, v.staffId, when!.day), await holidayRule(tx, when!.day, null), await facilityWarning(tx, v.facilityId, at(v.day, v.start), at(v.day, v.end))].filter(Boolean);
  if (said.length > 0 && !v.acknowledge) throw new NeedsOk(said.join(" "));
}

/** The session with what the checks need: the facility's map point and the agency's limits. */
async function load(tx: Tx, id: string) {
  const [row] = await tx
    .select({
      s: facilitySessions,
      lat: sql<number | null>`${facilities.addressLat}::float8`,
      lng: sql<number | null>`${facilities.addressLng}::float8`,
      radius: facilities.addressRadiusM,
      place: { addressLine: facilities.addressLine, city: facilities.city, zip: facilities.zip, phone: facilities.phone },
      today: viewerToday,
    })
    .from(facilitySessions)
    .innerJoin(facilities, eq(facilities.id, facilitySessions.facilityId))
    .where(eq(facilitySessions.id, id));
  if (!row) return null;
  const rules = await agencyRules(tx);
  const limits: CheckLimits = {
    radiusMeters: rules.checkInRadiusMeters,
    gpsAccuracyMeters: rules.gpsAccuracyMeters,
    scheduleWindowMinutes: rules.scheduleWindowMinutes,
    clockSkewMinutes: rules.clockSkewMinutes,
  };
  const address: AddressPoint | null = row.lat !== null && row.lng !== null ? { lat: row.lat, lng: row.lng, radiusMeters: row.radius } : null;
  return { s: row.s, address, place: row.place, limits, rules, today: row.today };
}

/** Q-29, D-175: the agency pays for miles, and for the drive to a session. */
const drivePaid = (rules: AgencyRules) => rules.payMiles && rules.mileageFacilitySessions;

/** Done sessions no live invoice bills yet, oldest first: one customer's, or every customer's (D-109). */
export async function sessionsToBill(tx: Tx, customerId?: string): Promise<(SessionToBill & { customerId: string })[]> {
  const rows = await tx
    .select({
      id: facilitySessions.id,
      customerId: sql<string>`${facilities.customerId}`,
      // The agency's day it took place: a day with a money meaning (D-26).
      day: sql<string>`${facilitySessions.checkInAt}::date::text`,
      facility: facilities.name,
      service: facilitySessions.service,
      topic: facilitySessions.topic,
      staff: staff.name,
      minutes: minutesApart(facilitySessions.checkInAt, facilitySessions.checkOutAt),
    })
    .from(facilitySessions)
    .innerJoin(facilities, eq(facilities.id, facilitySessions.facilityId))
    .innerJoin(staff, eq(staff.id, facilitySessions.staffId))
    .where(and(customerId ? eq(facilities.customerId, customerId) : isNotNull(facilities.customerId), eq(facilitySessions.status, "done"), sql`${billedBy} is null`))
    .orderBy(asc(facilitySessions.checkInAt));
  return rows.map((r) => ({ ...r, minutes: r.minutes ?? 0 }));
}

/** What a session bills: its hours to two decimals, or one session. */
export const billedQuantity = (unit: "hour" | "session", minutes: number) => (unit === "hour" ? Math.max(0.01, Math.round((minutes / 60) * 100) / 100) : 1);

/** Bills sessions on a draft invoice: one line each, at the customer's rate on its day. Returns how many. */
export async function billSessions(tx: Tx, invoice: { id: string; customerId: string }, ids: string[], rateOn: (service: SessionToBill["service"], day: string) => Promise<{ unit: "hour" | "session"; rateCents: number }>) {
  const open = new Map((await sessionsToBill(tx, invoice.customerId)).map((s) => [s.id, s]));
  for (const id of ids) {
    const s = open.get(id);
    if (!s) throw new Invalid("A session is billed already, or is not at one of this customer's facilities. Reload and try again");
    const rate = await rateOn(s.service, s.day);
    const quantity = billedQuantity(rate.unit, s.minutes);
    const what = s.service === "training" ? "Training" : "Consulting";
    const [line] = await tx
      .insert(privateInvoiceLines)
      .values({
        invoiceId: invoice.id,
        day: s.day,
        service: s.service,
        unit: rate.unit,
        description: `${what} at ${s.facility}${s.topic ? `: ${s.topic}` : ""}`.slice(0, 300),
        quantity,
        rateCents: rate.rateCents,
        amountCents: sql`round(${quantity}::numeric * ${rate.rateCents})`,
      })
      .returning({ id: privateInvoiceLines.id });
    await tx.update(facilitySessions).set({ invoiceLineId: line!.id }).where(eq(facilitySessions.id, id));
  }
  return ids.length;
}

export function facilitySessionRoutes(db: Db, routing: RoutingAdapter) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);
  const param = (c: Context<Env>) => {
    const id = c.req.param("id");
    return id && UUID.test(id) ? id : null;
  };
  const none = (c: Context<Env>) => fail(c, 404, "NOT_FOUND", "No session with that ID");

  // ?facility=<id>: a facility's sessions from 90 days back, in time order, and any older one still to fix (D-111).
  r.get("/facility-sessions", async (c) => {
    const facility = c.req.query("facility") ?? "";
    if (!UUID.test(facility)) return fail(c, 400, "VALIDATION", "Choose the facility");
    const body = await inTenant(c, async (tx): Promise<FacilitySessionList> => {
      const [today] = await tx.execute<{ d: string }>(sql`select ${viewerToday} as d`);
      const items = await sessionsWhere(tx, and(eq(facilitySessions.facilityId, facility), sql`(${facilitySessions.scheduledStart} >= ${dayStart(today!.d, -90)} or ${sessionOverdue})`));
      return { today: today!.d, items };
    });
    return c.json(body);
  });

  r.post("/facility-sessions", async (c) => {
    const input = parseSession(await c.req.json().catch(() => null), true) as Required<Pick<SessionChanges, "facilityId" | "staffId" | "service" | "day" | "start" | "end">> & SessionChanges;
    const body = await inTenant(c, async (tx) => {
      await checkBooking(tx, input);
      const [made] = await tx
        .insert(facilitySessions)
        .values({
          facilityId: input.facilityId,
          staffId: input.staffId,
          service: input.service,
          topic: input.topic ?? null,
          scheduledStart: at(input.day, input.start),
          scheduledEnd: at(input.day, input.end),
          createdBy: c.var.userId,
          updatedBy: c.var.userId,
        })
        .returning({ id: facilitySessions.id });
      await tx.insert(auditEvents).values(audit(c, "create", "facility_session", made!.id, null, { service: input.service }));
      return oneSession(tx, made!.id);
    });
    return c.json(body, 201);
  });

  // Moves a booked session, or cancels it with a reason.
  r.patch("/facility-sessions/:id", async (c) => {
    const id = param(c);
    if (!id) return none(c);
    const changes = parseSession(await c.req.json().catch(() => null), false);
    const body = await inTenant(c, async (tx) => {
      const current = await oneSession(tx, id);
      if (!current) return null;
      if (current.status !== "scheduled") throw new Invalid("Only a booked session that has not started can change");
      if (changes.cancelReason) {
        await tx
          .update(facilitySessions)
          .set({ status: "cancelled", cancelReason: changes.cancelReason, updatedAt: new Date(), updatedBy: c.var.userId })
          .where(eq(facilitySessions.id, id));
        await tx.insert(auditEvents).values(audit(c, "update", "facility_session", id, null, { status: "cancelled" }));
        return oneSession(tx, id);
      }
      const next = {
        facilityId: changes.facilityId ?? current.facility.id,
        staffId: changes.staffId ?? current.staff.id,
        day: changes.day ?? current.scheduledStart.day,
        start: changes.start ?? current.scheduledStart.time,
        end: changes.end ?? current.scheduledEnd.time,
        acknowledge: changes.acknowledge,
      };
      if (next.end <= next.start) throw new Invalid("The end time must be after the start time");
      await checkBooking(tx, next, id);
      await tx
        .update(facilitySessions)
        .set({
          facilityId: next.facilityId,
          staffId: next.staffId,
          service: changes.service ?? current.service,
          topic: changes.topic !== undefined ? changes.topic : current.topic,
          scheduledStart: at(next.day, next.start),
          scheduledEnd: at(next.day, next.end),
          updatedAt: new Date(),
          updatedBy: c.var.userId,
        })
        .where(eq(facilitySessions.id, id));
      await tx.insert(auditEvents).values(audit(c, "update", "facility_session", id, null, { moved: true }));
      return oneSession(tx, id);
    });
    return body ? c.json(body) : none(c);
  });

  // D-111: the office finishes a session nobody checked in to, or never checked out of, once its day has passed.
  // Pay and billing take these times. No phone was there, so there is no location and no drive to pay (Q-29).
  r.post("/facility-sessions/:id/held", async (c) => {
    const id = param(c);
    if (!id) return none(c);
    const input = parseSessionHeld(await c.req.json().catch(() => null));
    const body = await inTenant(c, async (tx) => {
      const [locked] = await tx.select({ id: facilitySessions.id }).from(facilitySessions).where(eq(facilitySessions.id, id)).for("update");
      const current = locked ? await oneSession(tx, id) : null;
      if (!current) return null;
      if (current.status === "done" || current.status === "cancelled") throw new Invalid("This session is finished already. Reload to see it");
      if (!current.overdue) throw new Invalid("The staff member can still check in and out today. Come back tomorrow if they do not");
      const { day, start, end } = input;
      if (current.checkIn && day !== current.checkIn.day) throw new Invalid(`The check-in was on ${shortDay(current.checkIn.day)}. Keep that day`);
      const [when] = await tx.execute<{ over: boolean }>(sql`select ${at(day, end)} <= now() as over`);
      if (!when!.over) throw new Invalid("Choose a day and time that have passed");
      const clash = await clashFor(tx, current.staff.id, at(day, start), at(day, end), { session: id });
      if (clash) throw new Invalid(`${current.staff.name} already has ${clash} that day`);
      const now = new Date();
      await tx
        .update(facilitySessions)
        .set({
          status: "done",
          // Held on another day than booked: it is paid and listed on the day it took place.
          ...(day !== current.scheduledStart.day ? { scheduledStart: at(day, start), scheduledEnd: at(day, end) } : {}),
          checkInAt: at(day, start),
          checkOutAt: at(day, end),
          heldNote: input.note,
          heldAt: now,
          heldBy: c.var.userId,
          updatedAt: now,
          updatedBy: c.var.userId,
        })
        .where(eq(facilitySessions.id, id));
      await tx.insert(auditEvents).values(audit(c, "update", "facility_session", id, null, { status: "done", held: true }));
      return oneSession(tx, id);
    });
    return body ? c.json(body) : none(c);
  });

  // The consultant app's session screen. Another person's session is not found.
  r.get("/me/facility-sessions/:id", async (c) => {
    if (!c.var.userId) return fail(c, 401, "AUTH_REQUIRED", "Sign in to see your sessions");
    const id = param(c);
    if (!id) return none(c);
    const body = await inTenant(c, async (tx): Promise<MySession | null> => {
      const l = await load(tx, id);
      if (!l || l.s.staffId !== c.var.userId) return null;
      const session = (await oneSession(tx, id))!;
      const now = new Date();
      return {
        session,
        limits: { gpsAccuracyMeters: l.limits.gpsAccuracyMeters, scheduleWindowMinutes: l.limits.scheduleWindowMinutes },
        minutesFromStart: minutesBetween(l.s.scheduledStart, now),
        minutesSoFar: l.s.checkInAt ? minutesBetween(l.s.checkInAt, l.s.checkOutAt ?? now) : null,
        addressOnMap: l.address !== null,
        placeCheck: session.status === "scheduled" || session.status === "in_progress" ? { address: l.address, places: [], radiusMeters: l.limits.radiusMeters } : null,
        place: l.place,
        point: l.address ? { lat: l.address.lat, lng: l.address.lng } : null,
        trip: await tripOf(tx, { kind: "session", id }),
        milesPaid: drivePaid(l.rules),
        costsLock: costsLockOf(l.s),
      };
    });
    return body ? c.json(body) : none(c);
  });

  r.post("/facility-sessions/:id/check-in", async (c) => {
    if (!c.var.userId) return fail(c, 401, "AUTH_REQUIRED", "Sign in to check in");
    const id = param(c);
    if (!id) return none(c);
    const input = parseCheckOut(await c.req.json().catch(() => null));
    const body = await inTenant(c, async (tx) => {
      const l = await load(tx, id);
      if (!l) return null;
      if (l.s.staffId !== c.var.userId) throw new Invalid("Only the person booked for this session can check in or out of it");
      // A repeat (a retry, or an offline batch sent twice, VISIT-06) returns the session as it is.
      if (l.s.checkInAt) return oneSession(tx, id);
      if (l.s.status === "cancelled") throw new Invalid("This session was cancelled");
      const replay = c.var.replayAt;
      const now = replay ?? new Date();
      const [on] = await tx.execute<{ day: string; booked: string }>(
        sql`select ${dayOf(sql`${now.toISOString()}::timestamptz`)} as day, ${dayOf(sql`${l.s.scheduledStart.toISOString()}::timestamptz`)} as booked`,
      );
      if (on!.day !== on!.booked) throw new Invalid(`This session is booked for ${shortDay(on!.booked!)}. Check in on that day`);
      const flags = checkInFlags(
        { card: "site", point: input.point, address: l.address, minutesFromStart: minutesBetween(l.s.scheduledStart, now), inAuthorization: true, deviceTime: input.deviceTime, serverTime: now },
        l.limits,
      );
      await tx
        .update(facilitySessions)
        .set({
          status: "in_progress",
          checkInAt: now,
          checkInLat: input.point?.lat ?? null,
          checkInLng: input.point?.lng ?? null,
          checkInAccuracyM: input.point?.accuracyMeters ?? null,
          offline: replay !== null,
          verification: flags.length ? "flagged" : "verified",
          flags,
          updatedAt: now,
          updatedBy: c.var.userId,
        })
        .where(eq(facilitySessions.id, id));
      // Q-29: the drive here is paid as mileage, and the next trip starts here.
      if (drivePaid(l.rules)) await recordTrip(tx, routing, { kind: "session", id, staffId: l.s.staffId }, input.point, l.rules, c.var.userId!);
      await tx.insert(auditEvents).values(audit(c, "update", "facility_session", id, null, { checkIn: "site", flags: flags.map((f) => f.code) }));
      return oneSession(tx, id);
    });
    return body ? c.json(body) : none(c);
  });

  // EXP-02, D-175: the person who drove changes the miles, as on a visit, until they are paid.
  r.put("/facility-sessions/:id/mileage", async (c) => {
    if (!c.var.userId) return fail(c, 401, "AUTH_REQUIRED", "Sign in to change miles");
    const id = param(c);
    if (!id) return none(c);
    const raw = await c.req.json().catch(() => null);
    const body = await inTenant(c, async (tx) => {
      // Held until the change is saved, so a payroll export waits for it.
      await tx.select({ id: facilitySessions.id }).from(facilitySessions).where(eq(facilitySessions.id, id)).for("update");
      const l = await load(tx, id);
      if (!l) return null;
      if (l.s.staffId !== c.var.userId) throw new Invalid("Only the person booked for this session can change its miles");
      if (!l.s.checkInAt || l.s.status === "cancelled") throw new Invalid("This session has not started, so it has no miles");
      if (costsLockOf(l.s)) throw new Invalid("This session is already in a payroll file, so its miles can't change");
      const { flags, said } = await claimMiles(tx, { kind: "session", id, staffId: l.s.staffId }, raw, { rules: l.rules, paid: drivePaid(l.rules), own: true, by: c.var.userId!, flags: l.s.flags });
      await tx
        .update(facilitySessions)
        .set({ flags, verification: flags.length ? "flagged" : "verified", updatedAt: new Date(), updatedBy: c.var.userId })
        .where(eq(facilitySessions.id, id));
      await tx.insert(auditEvents).values(audit(c, "update", "facility_session", id, null, said));
      return oneSession(tx, id);
    });
    return body ? c.json(body) : none(c);
  });

  // Ends the session: there is no note, so it is done at once.
  r.post("/facility-sessions/:id/check-out", async (c) => {
    if (!c.var.userId) return fail(c, 401, "AUTH_REQUIRED", "Sign in to check out");
    const id = param(c);
    if (!id) return none(c);
    const input = parseCheckOut(await c.req.json().catch(() => null));
    const body = await inTenant(c, async (tx) => {
      const l = await load(tx, id);
      if (!l) return null;
      if (l.s.staffId !== c.var.userId) throw new Invalid("Only the person booked for this session can check in or out of it");
      if (!l.s.checkInAt) throw new Invalid("Check in before you check out");
      if (l.s.checkOutAt) return oneSession(tx, id);
      const now = c.var.replayAt ?? new Date();
      if (now < l.s.checkInAt) throw new Invalid("The check-out is before the check-in. Check the phone's clock");
      const added = checkOutFlags(
        {
          point: input.point,
          address: l.address,
          minutes: minutesBetween(l.s.checkInAt, now),
          scheduledMinutes: minutesBetween(l.s.scheduledStart, l.s.scheduledEnd),
          units: 0,
          unitsLeft: 0,
          deviceTime: input.deviceTime,
          serverTime: now,
        },
        l.limits,
        l.s.flags,
      );
      const flags = [...l.s.flags, ...added];
      await tx
        .update(facilitySessions)
        .set({
          status: "done",
          checkOutAt: now,
          checkOutLat: input.point?.lat ?? null,
          checkOutLng: input.point?.lng ?? null,
          checkOutAccuracyM: input.point?.accuracyMeters ?? null,
          offline: l.s.offline || c.var.replayAt !== null,
          verification: flags.length ? "flagged" : "verified",
          flags,
          updatedAt: now,
          updatedBy: c.var.userId,
        })
        .where(eq(facilitySessions.id, id));
      await tx.insert(auditEvents).values(audit(c, "update", "facility_session", id, null, { checkOut: true, flags: added.map((f) => f.code) }));
      return oneSession(tx, id);
    });
    return body ? c.json(body) : none(c);
  });

  return r;
}

