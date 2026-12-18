// PLAT-01 flow 10: what switching a staff member off leaves behind. The API does
// it when the office deactivates someone now; the worker does it when a last day
// ends (D-59). Both run inside withTenant, so "today" is the agency's day.
import { and, eq, isNull, lt, ne, sql } from "drizzle-orm";
import * as authSchema from "./auth-schema.ts";
import type { Db, Tx } from "./client.ts";
import { disconnectCalendar } from "./calendar-sync.ts";
import { auditEvents, clients, conversationMembers, staff } from "./schema.ts";

/**
 * Their clients lose them as BCBA and their reports lose them as supervisor, until the office reassigns them.
 * MSG-04: they leave every conversation; what they wrote stays.
 * CAL-02: their calendar is disconnected; the worker takes Tendline's events back out.
 */
export async function releaseLeaver(tx: Tx, id: string): Promise<{ unassignedClients: number; unassignedReports: number; leftConversations: number; calendarsDisconnected: number }> {
  const freed = await tx.update(clients).set({ bcbaId: null }).where(eq(clients.bcbaId, id)).returning({ id: clients.id });
  const unled = await tx.update(staff).set({ supervisorId: null }).where(eq(staff.supervisorId, id)).returning({ id: staff.id });
  const left = await tx
    .update(conversationMembers)
    .set({ leftAt: sql`now()` })
    .where(and(eq(conversationMembers.staffId, id), isNull(conversationMembers.leftAt)))
    .returning({ id: conversationMembers.id });
  const calendarsDisconnected = await disconnectCalendar(tx, id);
  return { unassignedClients: freed.length, unassignedReports: unled.length, leftConversations: left.length, calendarsDisconnected };
}

/** Ends a person's membership of one agency and every session they hold there. */
export async function endMembership(db: Db, input: { tenantId: string; userId: string }): Promise<void> {
  await db.delete(authSchema.member).where(and(eq(authSchema.member.organizationId, input.tenantId), eq(authSchema.member.userId, input.userId)));
  await db
    .delete(authSchema.session)
    .where(and(eq(authSchema.session.userId, input.userId), eq(authSchema.session.activeOrganizationId, input.tenantId)));
}

/**
 * D-59: switch off everyone whose last day has ended. The last active Owner stays
 * on, so someone can still manage the agency; their last day stays set and the
 * next pass tries again. Returns the sign-ins to end, after the transaction.
 */
export async function switchOffLeavers(tx: Tx): Promise<{ ids: string[]; userIds: string[] }> {
  const due = await tx
    .select({ id: staff.id, userId: staff.userId, leavesOn: staff.leavesOn, owner: sql<boolean>`'owner' = any(${staff.roles})` })
    .from(staff)
    .where(and(eq(staff.active, true), lt(staff.leavesOn, sql`app.viewer_today()`)));
  const out = { ids: [] as string[], userIds: [] as string[] };
  for (const person of due) {
    if (person.owner) {
      const [others] = await tx
        .select({ n: sql<number>`count(*)::int` })
        .from(staff)
        .where(and(eq(staff.active, true), ne(staff.id, person.id), sql`'owner' = any(${staff.roles})`));
      if (others!.n === 0) continue;
    }
    await tx.update(staff).set({ active: false, leavesOn: null, updatedAt: new Date(), updatedBy: null }).where(eq(staff.id, person.id));
    const released = await releaseLeaver(tx, person.id);
    await tx.insert(auditEvents).values({
      actorType: "system",
      actorId: null,
      action: "update",
      entity: "staff",
      entityId: person.id,
      clientId: null,
      detail: { fields: ["active", "leavesOn"], lastDay: person.leavesOn, ...released },
    });
    out.ids.push(person.id);
    if (person.userId) out.userIds.push(person.userId);
  }
  return out;
}

/** Active Owners who stay: no last day set. Used to refuse a last day that would leave the agency with no Owner. */
export async function ownersStaying(tx: Tx, except: string): Promise<number> {
  const [row] = await tx
    .select({ n: sql<number>`count(*)::int` })
    .from(staff)
    .where(and(eq(staff.active, true), ne(staff.id, except), isNull(staff.leavesOn), sql`'owner' = any(${staff.roles})`));
  return row!.n;
}

/** Active, and not past a last day: between midnight and the worker's next pass a leaver is still active, but works no more. */
export const stillWorking = sql<boolean>`(${staff.active} and (${staff.leavesOn} is null or ${staff.leavesOn} >= app.viewer_today()))`;
