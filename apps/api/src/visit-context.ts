// What the visit screen shows around the visit itself (VISIT-21, D-94): where
// it is, the crisis plan to open, the units left, what was recorded last time,
// the newest signed note by anyone on the team (VISIT-20) and who to call. All
// of it is read inside the reader's client scope, so row-level security
// decides (0031). None of it leaves in a log.
import { and, desc, eq, inArray, lt, ne, notInArray } from "drizzle-orm";
import { clients, facilities, staff, visitBehaviors, visitGoalData, visits, type Tx } from "@tendline/db";
import type { MyVisitContext, StaffRole, UnitsPeriod, VisitCall, VisitGoal } from "@tendline/contracts";
import { goalValue } from "@tendline/domain";
import { contactsOf, shareableContacts } from "./client-people.ts";
import { crisisPlans } from "./my-clients.ts";
import { newAddressFor } from "./my-day.ts";
import { readsWholeNote } from "./individual-notes.ts";
import { lastNoteAbout } from "./team-notes.ts";
import { minutesApart } from "./time.ts";

type Visit = typeof visits.$inferSelect;

/** The person's visits that happened before this one. */
const before = (v: Visit) => and(eq(visits.clientId, v.clientId), ne(visits.id, v.id), lt(visits.scheduledStart, v.scheduledStart), notInArray(visits.status, ["scheduled", "cancelled", "missed"]));

/** A visit still to do or under way has an address; one that is over, or in the community, has none here. */
async function addressOf(tx: Tx, v: Visit): Promise<MyVisitContext["address"]> {
  if (!(v.status === "scheduled" || (v.status === "in_progress" && !v.checkOutAt))) return null;
  const [at] = v.facilityId
    ? await tx.select({ line: facilities.addressLine, city: facilities.city }).from(facilities).where(eq(facilities.id, v.facilityId))
    : v.locationType === "home"
      ? await tx.select({ line: clients.addressLine, city: clients.city }).from(clients).where(eq(clients.id, v.clientId))
      : [];
  return at?.line ? { line: at.line, city: at.city } : null;
}

/** Each goal's and each behavior's newest value from an earlier visit, whoever took it. */
async function lastTime(tx: Tx, v: Visit, goals: VisitGoal[], behaviors: string[]): Promise<MyVisitContext["lastTime"]> {
  const ids = goals.map((g) => g.goal.id);
  const taken = ids.length
    ? await tx
        .selectDistinctOn([visitGoalData.goalId], {
          goalId: visitGoalData.goalId,
          count: visitGoalData.count,
          seconds: visitGoalData.seconds,
          correct: visitGoalData.correct,
          incorrect: visitGoalData.incorrect,
          minutes: minutesApart(visits.checkInAt, visits.checkOutAt),
        })
        .from(visitGoalData)
        .innerJoin(visits, eq(visits.id, visitGoalData.visitId))
        .where(and(inArray(visitGoalData.goalId, ids), before(v)))
        .orderBy(visitGoalData.goalId, desc(visits.scheduledStart))
    : [];
  const counted = behaviors.length
    ? await tx
        .selectDistinctOn([visitBehaviors.behavior], { behavior: visitBehaviors.behavior, count: visitBehaviors.count, seconds: visitBehaviors.seconds })
        .from(visitBehaviors)
        .innerJoin(visits, eq(visits.id, visitBehaviors.visitId))
        .where(and(inArray(visitBehaviors.behavior, behaviors), before(v)))
        .orderBy(visitBehaviors.behavior, desc(visits.scheduledStart))
    : [];
  return {
    goals: taken.flatMap((d) => {
      const value = goalValue(goals.find((g) => g.goal.id === d.goalId)!.goal.method, d, d.minutes);
      return value ? [{ goalId: d.goalId, value: value.value }] : [];
    }),
    behaviors: counted,
  };
}

/** The facility's desk, the BCBA and the contacts the reader may see (VISIT-15), each with a phone to ring. */
async function callsFor(tx: Tx, v: Visit, roles: readonly StaffRole[]): Promise<VisitCall[]> {
  const [site] = v.facilityId ? await tx.select({ name: facilities.name, phone: facilities.phone }).from(facilities).where(eq(facilities.id, v.facilityId)) : [];
  const [bcba] = await tx.select({ name: staff.name, phone: staff.phone }).from(clients).innerJoin(staff, eq(staff.id, clients.bcbaId)).where(eq(clients.id, v.clientId));
  const people = await contactsOf(tx, v.clientId);
  const contacts = people ? shareableContacts(people, roles).items : [];
  return [
    ...(site?.phone ? [{ kind: "facility" as const, name: site.name, phone: site.phone }] : []),
    ...(bcba?.phone ? [{ kind: "bcba" as const, name: bcba.name, phone: bcba.phone }] : []),
    ...contacts.flatMap((c) => (c.phone ? [{ kind: "contact" as const, name: c.name, phone: c.phone, relationship: c.relationship, detail: c.detail, language: c.language }] : [])),
  ];
}

export async function visitContext(tx: Tx, v: Visit, units: { left: number; period: UnitsPeriod }, goals: VisitGoal[], behaviors: string[], roles: readonly StaffRole[]): Promise<MyVisitContext> {
  return {
    address: await addressOf(tx, v),
    newAddress: v.locationType === "home" && (await newAddressFor(tx, v.staffId, [{ v }])).length > 0,
    crisisPlanId: (await crisisPlans(tx, [v.clientId])).get(v.clientId)?.id ?? null,
    unitsLeft: Math.max(0, units.left),
    unitsPeriod: units.period,
    lastTime: await lastTime(tx, v, goals, behaviors),
    // Billing does not read whole notes, so it does not read a part of one either.
    lastNote: readsWholeNote(roles) ? await lastNoteAbout(tx, v.clientId, v) : null,
    calls: await callsFor(tx, v, roles),
  };
}
