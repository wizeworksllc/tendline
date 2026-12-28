// Check-in and check-out from the consultant app (VISIT-02, VISIT-03,
// VISIT-05, docs/03-architecture/visit-verification.md). Only the visit's own
// consultant acts. The phone sends the visit code's token, its location and its
// clock; the server runs every check and keeps the flags with the numbers
// behind them. Location is kept only at these two moments.
import { Hono, type Context } from "hono";
import { eq, sql } from "drizzle-orm";
import { auditEvents, authorizations, cards, clientPlaces, clients, facilities, staff, trips, visits, withTenant, type Db, type Tx } from "@tendline/db";
import type { MyVisit, StaffRole, VisitDetail } from "@tendline/contracts";
import { checkInFlags, checkOutFlags, mileageEdited, minutesBetween, unitsFor, type AddressPoint, type CheckLimits } from "@tendline/domain";
import type { RoutingAdapter } from "@tendline/adapter-routing";
import { audit } from "./audit.ts";
import { agencyRules } from "./holidays.ts";
import { type Env, fail, UUID, zoneOf } from "./http.ts";
import { dayOf, local, split, viewerToday } from "./time.ts";
import { Invalid, parseCheckIn, parseCheckOut, parseMileageClaim } from "./parse.ts";
import { recordTrip, typedTrip } from "./trips.ts";
import { costsChanged, visitForCosts } from "./visit-costs.ts";
import { visitDetail } from "./visits.ts";
import { behaviorsFor } from "./behavior.ts";
import { visitGoalsFor } from "./goals.ts";
import { finalPlanSteps } from "./individual-notes.ts";
import { visitContext } from "./visit-context.ts";

const shortDay = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });

/**
 * The visit with what the checks need: its raw times, the address it is checked
 * against and the agency's limits. A visit at a facility is checked against the
 * facility's address, not the client's home (VISIT-10).
 */
async function load(tx: Tx, id: string) {
  const detail = await visitDetail(tx, id);
  if (!detail) return null;
  const [row] = await tx
    .select({
      v: visits,
      lat: sql<number | null>`(case when ${visits.facilityId} is null then ${clients.addressLat} else ${facilities.addressLat} end)::float8`,
      lng: sql<number | null>`(case when ${visits.facilityId} is null then ${clients.addressLng} else ${facilities.addressLng} end)::float8`,
      radius: sql<number | null>`case when ${visits.facilityId} is null then ${clients.addressRadiusM} else ${facilities.addressRadiusM} end`,
      today: viewerToday,
      unitsLeft: sql<number>`(${authorizations.unitsAuthorized} - ${authorizations.unitsUsed})::float8`,
    })
    .from(visits)
    .innerJoin(clients, eq(clients.id, visits.clientId))
    .leftJoin(facilities, eq(facilities.id, visits.facilityId))
    .innerJoin(authorizations, eq(authorizations.id, visits.authorizationId))
    .where(eq(visits.id, id));
  const rules = await agencyRules(tx);
  const limits: CheckLimits = {
    radiusMeters: rules.checkInRadiusMeters,
    gpsAccuracyMeters: rules.gpsAccuracyMeters,
    scheduleWindowMinutes: rules.scheduleWindowMinutes,
    clockSkewMinutes: rules.clockSkewMinutes,
  };
  const address: AddressPoint | null = row!.lat !== null && row!.lng !== null ? { lat: row!.lat, lng: row!.lng, radiusMeters: row!.radius } : null;
  // VISIT-03: a visit in the community passes near a place saved for the client. A facility visit is checked at the facility only.
  const places: AddressPoint[] = row!.v.facilityId
    ? []
    : (await tx.select({ lat: clientPlaces.lat, lng: clientPlaces.lng }).from(clientPlaces).where(eq(clientPlaces.clientId, row!.v.clientId))).map((p) => ({ ...p, radiusMeters: null }));
  return { detail, v: row!.v, address, places, limits, rules, today: row!.today, unitsLeft: row!.unitsLeft };
}
type Loaded = NonNullable<Awaited<ReturnType<typeof load>>>;

/** The day a moment falls on, on the consultant's own clock, like the visit's day they see. */
async function dayAt(tx: Tx, at: Date): Promise<string> {
  const [row] = await tx.execute<{ day: string }>(sql`select ${dayOf(sql`${at.toISOString()}::timestamptz`)} as day`);
  return row!.day;
}

/** The steps to follow during the visit (finalPlanSteps). */
const planSteps = (tx: Tx, v: VisitDetail): Promise<MyVisit["plan"]> => finalPlanSteps(tx, v.client.id, v.service.kind);

async function myVisit(tx: Tx, l: Loaded, now: Date, roles: readonly StaffRole[]): Promise<MyVisit> {
  const behaviors = await behaviorsFor(tx, l.detail.id, l.detail.client.id);
  const goals = await visitGoalsFor(tx, l.detail.id, l.detail.client.id, l.detail.service.kind);
  const minutesSoFar = l.v.checkInAt ? minutesBetween(l.v.checkInAt, l.v.checkOutAt ?? now) : null;
  const [log] = await tx
    .select({ submitted: local(sql`${visits.submittedAt}`), id: staff.id, name: staff.name })
    .from(visits)
    .leftJoin(staff, sql`${staff.id} = (select s.supervisor_id from app.staff s where s.id = ${l.detail.staff.id})`)
    .where(eq(visits.id, l.detail.id));
  return {
    visit: l.detail,
    submittedAt: split(log?.submitted ?? null),
    reviewer: log?.id && log.name ? { id: log.id, name: log.name } : null,
    limits: {
      gpsAccuracyMeters: l.limits.gpsAccuracyMeters,
      scheduleWindowMinutes: l.limits.scheduleWindowMinutes,
      mileageFlagPercent: l.rules.mileageFlagPercent,
    },
    minutesFromStart: minutesBetween(l.v.scheduledStart, now),
    minutesSoFar,
    unitsSoFar: minutesSoFar === null ? null : unitsFor(minutesSoFar, l.detail.service.unit),
    addressOnMap: l.address !== null,
    placeCheck: l.v.status === "scheduled" ? { address: l.address, places: l.places, radiusMeters: l.limits.radiusMeters } : null,
    plan: await planSteps(tx, l.detail),
    behaviors,
    goals,
    ...(await visitContext(tx, l.v, l.unitsLeft, goals, behaviors.map((b) => b.behavior), roles)),
  };
}

/** Only the consultant booked for the visit checks in or out of it. */
function ownVisit(c: Context<Env>, l: Loaded) {
  if (c.var.userId !== l.detail.staff.id) throw new Invalid(`Only ${l.detail.staff.name}, who is booked for this visit, can check in or out of it`);
}

export function checkInRoutes(db: Db, routing: RoutingAdapter) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);
  const visitId = (c: Context<Env>) => {
    const id = c.req.param("id");
    return id && UUID.test(id) ? id : null;
  };

  // The visit, check-in and check-out screens. Audited as a view of the visit.
  r.get("/me/visits/:id", async (c) => {
    if (!c.var.userId) return fail(c, 401, "AUTH_REQUIRED", "Sign in to see your visits");
    const id = visitId(c);
    if (!id) return fail(c, 404, "NOT_FOUND", "Not found");
    const body = await inTenant(c, async (tx) => {
      const l = await load(tx, id);
      if (!l || l.detail.staff.id !== c.var.userId) return null;
      const mine = await myVisit(tx, l, new Date(), c.var.roles);
      // VISIT-20: part of a teammate's note is on the screen too, so the row names that visit.
      await tx.insert(auditEvents).values(audit(c, "view", "visit", id, l.detail.client.id, { mine: true, ...(mine.lastNote ? { lastNote: mine.lastNote.noteId } : {}) }));
      return mine;
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", "Not found");
  });

  r.post("/visits/:id/check-in", async (c) => {
    if (!c.var.userId) return fail(c, 401, "AUTH_REQUIRED", "Sign in to check in");
    const id = visitId(c);
    if (!id) return fail(c, 404, "NOT_FOUND", "Not found");
    const input = parseCheckIn(await c.req.json().catch(() => null));
    const body = await inTenant(c, async (tx): Promise<VisitDetail | null> => {
      const l = await load(tx, id);
      if (!l) return null;
      ownVisit(c, l);
      // A repeat of the same check-in (a retry after a dropped connection, or an offline batch sent
      // twice, VISIT-06) returns the visit as it is, even once it is checked out.
      if (l.v.checkInAt) {
        if (l.v.status === "in_progress") return l.detail;
        throw new Invalid("This visit was already checked into");
      }
      if (l.v.status === "cancelled") throw new Invalid("This visit was cancelled");
      if (l.v.status !== "scheduled") throw new Invalid("This visit can't be checked into");
      // An offline check-in counts on the day it happened, not the day it was sent.
      const replay = c.var.replayAt;
      const day = replay ? await dayAt(tx, replay) : l.today;
      if (l.detail.scheduledStart.day !== day) {
        throw new Invalid(`This visit is booked for ${shortDay(l.detail.scheduledStart.day)}. Check in on that day`);
      }

      if (input.method === "site" && !l.v.facilityId) throw new Invalid("This visit is not at a facility. Scan the individual's visit code, or check in by hand");
      let card: { id: string | null; state: "match" | "other_client" | "inactive" | "site" } | null = input.method === "site" ? { id: null, state: "site" } : null;
      if (input.method === "qr") {
        // Row security keeps the search inside this agency: another agency's card is unknown here.
        const [found] = await tx.select().from(cards).where(eq(cards.token, input.token!));
        if (!found) throw new Invalid("That code isn't one of this agency's visit codes. Scan the individual's visit code, or check in by hand");
        card = { id: found.id, state: found.deactivatedAt ? "inactive" : found.clientId !== l.detail.client.id ? "other_client" : "match" };
      }

      const now = replay ?? new Date();
      const flags = checkInFlags(
        {
          card: card?.state ?? null,
          point: input.point,
          address: l.address,
          places: l.places,
          minutesFromStart: minutesBetween(l.v.scheduledStart, now),
          inAuthorization: day >= l.detail.authorization.startDate && day <= l.detail.authorization.endDate,
          deviceTime: input.deviceTime,
          serverTime: now,
        },
        l.limits,
      );
      await tx
        .update(visits)
        .set({
          status: "in_progress",
          checkInAt: now,
          checkInLat: input.point?.lat ?? null,
          checkInLng: input.point?.lng ?? null,
          checkInAccuracyM: input.point?.accuracyMeters ?? null,
          checkInCardId: card?.id ?? null,
          checkInMethod: input.method,
          manualReasonCode: input.reason,
          manualReason: input.note,
          offline: replay !== null,
          verification: flags.length ? "flagged" : "verified",
          flags,
          updatedAt: now,
          updatedBy: c.var.userId,
        })
        .where(eq(visits.id, id));
      const typedMiles = await recordTrip(tx, routing, { kind: "visit", id, staffId: l.v.staffId }, input.point, l.rules, c.var.userId!);
      if (typedMiles) await tx.update(visits).set({ flags: [...flags, typedMiles], verification: "flagged" }).where(eq(visits.id, id));
      // A turned-off code in use may be lost or copied: Operations hears at once (visit-verification.md, visit code lifecycle step 4).
      // A visit is checked into once, so this runs once a visit. No ON CONFLICT: that reads
      // other people's notices, which the own_rows policy forbids.
      if (card?.state === "inactive") {
        await tx.execute(sql`
          insert into app.notifications (staff_id, kind, entity_id, dedupe_key)
          select s.id, 'card_inactive_scan', ${id}, ${`card_inactive_scan:${id}`} from app.staff s where s.active and 'operations' = any(s.roles)`);
      }
      // VISIT-05: checked in by hand because the card was missing or would not read: Operations reprints it (user-flows.md, flow 2).
      if (input.method === "manual" && (input.reason === "card_missing" || input.reason === "code_unreadable")) {
        await tx.execute(sql`
          insert into app.notifications (staff_id, kind, entity_id, dedupe_key)
          select s.id, 'card_reprint_needed', ${id}, ${`card_reprint_needed:${id}`} from app.staff s where s.active and 'operations' = any(s.roles)`);
      }
      await tx.insert(auditEvents).values(audit(c, "update", "visit", id, l.detail.client.id, { checkIn: input.method, flags: flags.map((f) => f.code) }));
      return visitDetail(tx, id);
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", "Not found");
  });

  // Units are worked out here. The visit stays in progress until its note is signed (VISIT-09).
  r.post("/visits/:id/check-out", async (c) => {
    if (!c.var.userId) return fail(c, 401, "AUTH_REQUIRED", "Sign in to check out");
    const id = visitId(c);
    if (!id) return fail(c, 404, "NOT_FOUND", "Not found");
    const input = parseCheckOut(await c.req.json().catch(() => null));
    const body = await inTenant(c, async (tx): Promise<VisitDetail | null> => {
      const l = await load(tx, id);
      if (!l) return null;
      ownVisit(c, l);
      if (!l.v.checkInAt) throw new Invalid("Check in before you check out");
      if (l.v.checkOutAt) return l.detail;
      if (l.v.status !== "in_progress") throw new Invalid("This visit can't be checked out of");

      const now = c.var.replayAt ?? new Date();
      if (now < l.v.checkInAt) throw new Invalid("The check-out is before the check-in. Check the phone's clock");
      const minutes = minutesBetween(l.v.checkInAt, now);
      const units = unitsFor(minutes, l.detail.service.unit);
      const added = checkOutFlags(
        {
          point: input.point,
          address: l.address,
          places: l.places,
          minutes,
          scheduledMinutes: minutesBetween(l.v.scheduledStart, l.v.scheduledEnd),
          units,
          unitsLeft: l.unitsLeft,
          deviceTime: input.deviceTime,
          serverTime: now,
        },
        l.limits,
        l.v.flags,
      );
      const flags = [...l.v.flags, ...added];
      await tx
        .update(visits)
        .set({
          checkOutAt: now,
          checkOutLat: input.point?.lat ?? null,
          checkOutLng: input.point?.lng ?? null,
          checkOutAccuracyM: input.point?.accuracyMeters ?? null,
          units,
          offline: l.v.offline || c.var.replayAt !== null,
          verification: flags.length ? "flagged" : "verified",
          flags,
          updatedAt: now,
          updatedBy: c.var.userId,
        })
        .where(eq(visits.id, id));
      await tx.insert(auditEvents).values(audit(c, "update", "visit", id, l.detail.client.id, { checkOut: true, units, flags: added.map((f) => f.code) }));
      return visitDetail(tx, id);
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", "Not found");
  });

  // EXP-02, D-164: claim different miles, add them to a visit nobody checked into, or take them off (0).
  r.put("/visits/:id/mileage", async (c) => {
    if (!c.var.userId) return fail(c, 401, "AUTH_REQUIRED", "Sign in to change miles");
    const id = visitId(c);
    if (!id) return fail(c, 404, "NOT_FOUND", "Not found");
    const raw = await c.req.json().catch(() => null);
    const body = await inTenant(c, async (tx): Promise<VisitDetail | null> => {
      const v = await visitForCosts(c, tx, id);
      if (!v) return null;
      const [had] = await tx.select().from(trips).where(eq(trips.visitId, id));
      const claim = parseMileageClaim(raw, had?.calculatedMiles ?? null);
      const trip = had ?? (await typedTrip(tx, id, c.var.userId!));
      const rules = await agencyRules(tx);
      // EXP-01: miles typed for a first trip from home whose road distance is unknown are the whole drive, so the usual commute comes off them as it would off a worked-out distance.
      let commuteOff = trip.commuteMiles;
      if (trip.fromKind === "home" && trip.roadMiles === null) {
        const [person] = await tx.select({ commute: staff.commuteMiles }).from(staff).where(eq(staff.id, v.staffId));
        commuteOff = rules.mileageDeductCommute ? Math.min(person?.commute ?? 0, claim.claimedMiles) : 0;
        claim.claimedMiles = Math.round((claim.claimedMiles - commuteOff) * 10) / 10;
      }
      // The flag asks the office to look, so miles the office typed carry none, nor do none at all.
      const edited = v.own && trip.fromKind !== "typed" && claim.claimedMiles > 0 && mileageEdited(trip.calculatedMiles, claim.claimedMiles, rules);
      const flags = [
        ...v.flags.filter((f) => f.code !== "MILEAGE_EDITED"),
        ...(edited ? [{ code: "MILEAGE_EDITED" as const, workedOutMiles: trip.calculatedMiles, claimedMiles: claim.claimedMiles }] : []),
      ];
      const now = new Date();
      await tx
        .update(trips)
        .set({ claimedMiles: claim.claimedMiles, commuteMiles: commuteOff, editReason: claim.reason, updatedAt: now, updatedBy: c.var.userId })
        .where(eq(trips.id, trip.id));
      await tx
        .update(visits)
        .set({ flags, ...(v.checkInAt ? { verification: flags.length ? ("flagged" as const) : ("verified" as const) } : {}), updatedAt: now, updatedBy: c.var.userId })
        .where(eq(visits.id, id));
      const reopened = await costsChanged(c, tx, v);
      await tx.insert(auditEvents).values(audit(c, "update", "visit", id, v.clientId, { mileage: claim.claimedMiles, was: had?.claimedMiles ?? null, flagged: edited, reasonGiven: Boolean(claim.reason), ...(reopened ? { decision: "reopened" } : {}) }));
      return visitDetail(tx, id);
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", "Not found");
  });

  return r;
}
