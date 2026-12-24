// VISIT-30 (D-146): a service log for a visit nobody checked into. The person
// types the day and the times: for a booked visit that has no log, or for one
// nobody booked, which this also makes. Nothing proves the times, so the visit
// is flagged and a person always reviews it before it can be billed.
import { Hono, type Context } from "hono";
import { and, asc, eq, sql } from "drizzle-orm";
import { auditEvents, authorizations, clients, staff, vendorServices, visits, withTenant, type Db, type Tx } from "@tendline/db";
import { BOOKABLE_ROLES, type UnloggedVisits, type VisitDetail, type VisitFlag } from "@tendline/contracts";
import { unitsFor } from "@tendline/domain";
import { audit } from "./audit.ts";
import { clashFor } from "./facility-sessions.ts";
import { type Env, fail, zoneOf } from "./http.ts";
import { Invalid, parseServiceLogDetails, parseTypedServiceLog } from "./parse.ts";
import { currentLogForm } from "./service-log-templates.ts";
import { at, local, minutesApart, split } from "./time.ts";
import { mustBeWhole } from "./visit-submit.ts";
import { mustBeOwn, ownOnly, placeOf, visitDetail } from "./visits.ts";

/** Where a visit nobody booked was, as the booking says it: the log's own location holds the exact place. */
const BOOKED_AT = { facility: "facility", community_outing: "community" } as const;

export function typedServiceLogRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);

  // The booked visits whose time has passed and nobody checked into. A consultant gets their own.
  r.get("/service-logs/unlogged", async (c) => {
    const own = ownOnly(c);
    const body = await inTenant(c, async (tx): Promise<UnloggedVisits> => {
      const rows = await tx
        .select({
          id: visits.id,
          client: { id: clients.id, firstName: clients.firstName, lastName: clients.lastName, uci: clients.uci },
          staff: { id: staff.id, name: staff.name },
          authorizationId: visits.authorizationId,
          serviceName: vendorServices.name,
          unit: vendorServices.unit,
          kind: vendorServices.kind,
          regionalCenterId: vendorServices.regionalCenterId,
          start: local(visits.scheduledStart),
          end: local(visits.scheduledEnd),
          facilityId: visits.facilityId,
        })
        .from(visits)
        .innerJoin(authorizations, eq(authorizations.id, visits.authorizationId))
        .innerJoin(vendorServices, eq(vendorServices.id, authorizations.vendorServiceId))
        .innerJoin(clients, eq(clients.id, visits.clientId))
        .innerJoin(staff, eq(staff.id, visits.staffId))
        .where(and(eq(visits.status, "scheduled"), sql`${visits.scheduledEnd} <= now()`, own ? eq(visits.staffId, own) : undefined))
        .orderBy(asc(visits.scheduledStart));
      await tx.insert(auditEvents).values(audit(c, "view", "visit", null, null, { list: "unlogged", count: rows.length }));
      return { visits: rows.map((x) => ({ ...x, start: split(x.start)!, end: split(x.end)! })) };
    });
    return c.json(body);
  });

  r.post("/service-logs", async (c) => {
    const input = parseTypedServiceLog(await c.req.json().catch(() => null));
    mustBeOwn(c, input.staffId);
    const body = await inTenant(c, async (tx): Promise<VisitDetail | null> => {
      const from = at(input.day, input.start);
      const to = at(input.day, input.end);
      if (input.visitId) {
        const [booked] = await tx.select().from(visits).where(eq(visits.id, input.visitId));
        if (!booked || booked.clientId !== input.clientId || booked.staffId !== input.staffId || booked.authorizationId !== input.authorizationId) return null;
        if (booked.status !== "scheduled") throw new Invalid("This visit already has its service log. Open that one");
      }
      const [auth] = await tx
        .select({ a: authorizations, unit: vendorServices.unit, kind: vendorServices.kind })
        .from(authorizations)
        .innerJoin(vendorServices, eq(vendorServices.id, authorizations.vendorServiceId))
        .innerJoin(clients, eq(clients.id, authorizations.clientId))
        .where(and(eq(authorizations.id, input.authorizationId), eq(authorizations.clientId, input.clientId)));
      if (!auth) throw new Invalid("Choose one of this individual's services");
      const [person] = await tx.select().from(staff).where(eq(staff.id, input.staffId));
      if (!person || !person.roles.some((role) => (BOOKABLE_ROLES as readonly string[]).includes(role))) throw new Invalid("Choose a consultant or BCBA");
      const [when] = await tx.execute<{ over: boolean; service: string; minutes: number }>(
        sql`select ${to} <= now() as over, (${from})::date::text as service, ${minutesApart(from, to)} as minutes`,
      );
      if (!when!.over) throw new Invalid("The visit is not over yet. A service log is for a visit that already happened");
      const clash = await clashFor(tx, input.staffId, from, to, { visit: input.visitId ?? undefined });
      if (clash) throw new Invalid(`${person.name} already has ${clash} that day`);

      const facilityId = input.location.place === "facility" ? await placeOf(tx, "facility", input.location.facilityId) : null;
      const detail = input.location.place === "facility" ? null : (input.location.detail ?? null);
      const form = await currentLogForm(tx, auth.kind);
      const { answers, ...words } = parseServiceLogDetails(input.details, form.fields);
      if (input.submit) mustBeWhole({ place: input.location.place, facility: facilityId ? { id: facilityId, name: "" } : null, detail }, form.fields, { ...words, answers });

      const units = unitsFor(when!.minutes, auth.unit);
      const left = auth.a.unitsAuthorized - auth.a.unitsUsed;
      const flags: VisitFlag[] = [
        { code: "TIMES_TYPED" },
        ...(when!.service < auth.a.startDate || when!.service > auth.a.endDate ? [{ code: "OUTSIDE_AUTH_DATES" as const }] : []),
        ...(units > left ? [{ code: "UNITS_EXCEEDED" as const, units: Math.round((units - Math.max(0, left)) * 100) / 100 }] : []),
      ];
      const now = new Date();
      const log = {
        checkInAt: from,
        checkOutAt: to,
        checkInMethod: "typed" as const,
        verification: "flagged" as const,
        flags,
        units,
        serviceLogPlace: input.location.place,
        serviceLogFacilityId: facilityId,
        serviceLogPlaceDetail: detail,
        ...words,
        serviceLogAnswers: answers,
        status: input.submit ? ("submitted" as const) : ("in_progress" as const),
        ...(input.submit ? { submittedAt: now, submittedBy: c.var.userId, serviceLogTemplateId: form.id } : {}),
        updatedAt: now,
        updatedBy: c.var.userId,
      };
      let id = input.visitId;
      if (id) {
        // Only a visit still waiting: a check-in at the same moment wins.
        const done = await tx.update(visits).set(log).where(and(eq(visits.id, id), eq(visits.status, "scheduled"))).returning({ id: visits.id });
        if (!done.length) throw new Invalid("This visit already has its service log. Open that one");
      } else {
        const place = input.location.place;
        const [made] = await tx
          .insert(visits)
          .values({
            clientId: input.clientId,
            authorizationId: input.authorizationId,
            staffId: input.staffId,
            scheduledStart: from,
            scheduledEnd: to,
            locationType: place === "facility" || place === "community_outing" ? BOOKED_AT[place] : "home",
            facilityId,
            createdBy: c.var.userId,
            ...log,
          })
          .returning({ id: visits.id });
        id = made!.id;
      }
      // The words and the place never go in the audit trail.
      await tx.insert(auditEvents).values(audit(c, input.visitId ? "update" : "create", "visit", id, input.clientId, { typedTimes: true, submitted: input.submit, flags: flags.map((f) => f.code) }));
      return visitDetail(tx, id);
    });
    return body ? c.json(body, input.visitId ? 200 : 201) : fail(c, 404, "NOT_FOUND", "Not found");
  });

  return r;
}
