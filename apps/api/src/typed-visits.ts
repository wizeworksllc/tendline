// VISIT-30, D-170: a visit whose times a person typed, because it was over when
// it was saved and nobody checked in. Nothing proves the times, so the visit is
// flagged and a person always reviews it before it can be billed. Its service
// log is open: it is submitted from the visit, never from the form.
import { and, asc, eq, ne, notInArray, sql, type SQL } from "drizzle-orm";
import { authorizations, clients, staff, vendorServices, visits, type Tx } from "@tendline/db";
import { BOOKABLE_ROLES, type ServiceLogLocationInput, type ServiceLogPlace, type VisitFlag, type VisitLocation } from "@tendline/contracts";
import { unitsFor } from "@tendline/domain";
import { clashFor } from "./facility-sessions.ts";
import { AlreadyBooked, Invalid, parseServiceLogDetails } from "./parse.ts";
import { currentLogForm } from "./service-log-templates.ts";
import { at, local, minutesApart, split } from "./time.ts";
import { placeOf } from "./visits.ts";
import { leftIn } from "./units.ts";

/**
 * The booking's own three kinds of place, from the exact location: what check-in is measured against. Only a visit at
 * home shows the home address to its consultant, so every place that is neither the home nor a facility is "community".
 */
const BOOKED_AS: Record<ServiceLogPlace, VisitLocation> = {
  facility: "facility",
  home: "home",
  on_site: "home",
  community_outing: "community",
  telephone: "community",
  telehealth: "community",
  office: "community",
  other: "community",
};
export const bookedAs = (place: ServiceLogPlace): VisitLocation => BOOKED_AS[place];

/** The location, as a visit keeps it: for check-in, and on its service log. */
export async function placeColumns(tx: Tx, p: ServiceLogLocationInput) {
  const facilityId = p.place === "facility" ? await placeOf(tx, "facility", p.facilityId) : null;
  return {
    locationType: bookedAs(p.place),
    facilityId,
    serviceLogPlace: p.place,
    serviceLogFacilityId: facilityId,
    serviceLogPlaceDetail: p.place === "facility" ? null : (p.detail ?? null),
  };
}

/** What was written on the service log, on the form of the service. Empty is fine: it is written later. */
export async function detailColumns(tx: Tx, authorizationId: string, raw: unknown) {
  const [service] = await tx
    .select({ kind: vendorServices.kind })
    .from(authorizations)
    .innerJoin(vendorServices, eq(vendorServices.id, authorizations.vendorServiceId))
    .where(eq(authorizations.id, authorizationId));
  const { answers, ...words } = parseServiceLogDetails(raw, (await currentLogForm(tx, service?.kind ?? null)).fields);
  return { ...words, serviceLogAnswers: answers };
}

/** Whether a day and an end time, on the reader's clock, are over. */
export async function isOver(tx: Tx, day: string, end: string): Promise<boolean> {
  const [x] = await tx.execute<{ over: boolean }>(sql`select ${at(day, end)} <= now() as over`);
  return x!.over;
}

/** Another visit the same individual has at that time. The person can still add this one, once they say it is a different visit. */
export async function refuseDouble(tx: Tx, clientId: string, from: SQL, to: SQL, self?: string) {
  const [v] = await tx
    .select({ id: visits.id, staffId: visits.staffId, staffName: staff.name, start: local(visits.scheduledStart), end: local(visits.scheduledEnd) })
    .from(visits)
    .innerJoin(staff, eq(staff.id, visits.staffId))
    .where(
      and(
        eq(visits.clientId, clientId),
        notInArray(visits.status, ["cancelled", "missed"]),
        sql`${visits.scheduledStart} < ${to}`,
        sql`${visits.scheduledEnd} > ${from}`,
        self ? ne(visits.id, self) : undefined,
      ),
    )
    .orderBy(asc(visits.scheduledStart))
    .limit(1);
  if (v) throw new AlreadyBooked({ visitId: v.id, staff: { id: v.staffId, name: v.staffName }, start: split(v.start)!, end: split(v.end)! });
}

/** The checks a visit with typed times meets, and what it keeps. Throws Invalid with what to put right. */
export async function typedColumns(
  tx: Tx,
  v: { clientId: string; authorizationId: string; staffId: string; day: string; start: string; end: string; different?: boolean | undefined },
  self?: string,
) {
  const from = at(v.day, v.start);
  const to = at(v.day, v.end);
  const [auth] = await tx
    .select({ a: authorizations, unit: vendorServices.unit })
    .from(authorizations)
    .innerJoin(vendorServices, eq(vendorServices.id, authorizations.vendorServiceId))
    .innerJoin(clients, eq(clients.id, authorizations.clientId))
    .where(and(eq(authorizations.id, v.authorizationId), eq(authorizations.clientId, v.clientId)));
  if (!auth) throw new Invalid("Choose one of this individual's services");
  const [person] = await tx.select().from(staff).where(eq(staff.id, v.staffId));
  if (!person || !person.roles.some((role) => (BOOKABLE_ROLES as readonly string[]).includes(role))) throw new Invalid("Choose a consultant or BCBA");
  if (!v.different) await refuseDouble(tx, v.clientId, from, to, self);
  const clash = await clashFor(tx, v.staffId, from, to, { visit: self, notClient: v.different ? v.clientId : undefined });
  if (clash) throw new Invalid(`${person.name} already has ${clash} that day`);
  const [when] = await tx.execute<{ service: string; minutes: number }>(sql`select (${from})::date::text as service, ${minutesApart(from, to)} as minutes`);
  const units = unitsFor(when!.minutes, auth.unit);
  // D-177: by the month, the visit's own month.
  const left = await leftIn(tx, auth.a.id, when!.service.slice(0, 7));
  const flags: VisitFlag[] = [
    { code: "TIMES_TYPED" },
    ...(when!.service < auth.a.startDate || when!.service > auth.a.endDate ? [{ code: "OUTSIDE_AUTH_DATES" as const }] : []),
    ...(units > left ? [{ code: "UNITS_EXCEEDED" as const, units: Math.round((units - Math.max(0, left)) * 100) / 100 }] : []),
  ];
  return { checkInAt: from, checkOutAt: to, checkInMethod: "typed" as const, verification: "flagged" as const, flags, units };
}
