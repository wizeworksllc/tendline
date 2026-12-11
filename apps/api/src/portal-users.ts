// PORTAL-01: everyone who signs in to the family portal, for Settings: Users.
// One person may be a contact for several clients; they show once.
import { Hono, type Context } from "hono";
import { and, asc, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { auditEvents, clientContacts, clients, withTenant, type Db, type Tx } from "@tendline/db";
import type { PortalUser, PortalUserList } from "@tendline/contracts";
import { audit } from "./audit.ts";
import { zoneOf, type Env } from "./http.ts";

const iso = (t: Date | string | null | undefined) => (t == null ? null : new Date(t).toISOString());

/**
 * When each portal person last used the portal: the newer of their newest sign-in
 * session and their newest audited action. Sign-in sessions live in the shared
 * database (TEN-09); portal actions are audited with the same person ID.
 */
export async function portalLastActive(db: Db, tx: Tx, userIds: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (!userIds.length) return out;
  const [sessions, acted] = await Promise.all([
    db.execute<{ id: string; at: Date | string }>(sql`
      select user_id as id, max(greatest(created_at, updated_at)) as at
      from auth.session where user_id in (${sql.join(userIds.map((u) => sql`${u}`), sql`, `)}) group by user_id`),
    tx
      .select({ id: auditEvents.actorId, at: sql<Date | string>`max(${auditEvents.at})` })
      .from(auditEvents)
      .where(and(eq(auditEvents.actorType, "portal"), inArray(auditEvents.actorId, userIds)))
      .groupBy(auditEvents.actorId),
  ]);
  for (const x of [...sessions, ...acted]) {
    if (!x.id || x.at == null) continue;
    const at = new Date(x.at).toISOString();
    const had = out.get(x.id);
    if (!had || at > had) out.set(x.id, at);
  }
  return out;
}

export function portalUserRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) =>
    withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);

  r.get("/portal-users", async (c) => {
    const rows = await inTenant(c, (tx) =>
      tx
        .select({
          userId: clientContacts.userId,
          name: clientContacts.name,
          email: clientContacts.email,
          language: clientContacts.language,
          relationship: clientContacts.relationship,
          invitedAt: clientContacts.portalInvitedAt,
          updatedAt: clientContacts.updatedAt,
          client: { id: clients.id, firstName: clients.firstName, lastName: clients.lastName },
        })
        .from(clientContacts)
        .innerJoin(clients, eq(clients.id, clientContacts.clientId))
        .where(and(isNotNull(clientContacts.userId), isNull(clientContacts.archivedAt)))
        .orderBy(asc(clients.lastName), asc(clients.firstName)),
    );
    const userIds = [...new Set(rows.map((x) => x.userId!))];
    const body = await inTenant(c, async (tx): Promise<PortalUserList> => {
      const last = await portalLastActive(db, tx, userIds);
      const people = new Map<string, PortalUser>();
      // When each person's newest contact record changed: its name, email and language win.
      const newest = new Map<string, number>();
      for (const x of rows) {
        const id = x.userId!;
        const seen = people.get(id);
        const touched = new Date(x.updatedAt).getTime();
        const invited = iso(x.invitedAt);
        if (!seen) {
          people.set(id, { userId: id, name: x.name, email: x.email, language: x.language, clients: [], invitedAt: invited, lastActive: null });
          newest.set(id, touched);
        } else {
          if (touched > newest.get(id)!) {
            Object.assign(seen, { name: x.name, email: x.email, language: x.language });
            newest.set(id, touched);
          }
          if (invited && (!seen.invitedAt || invited < seen.invitedAt)) seen.invitedAt = invited;
        }
        people.get(id)!.clients.push({ ...x.client, relationship: x.relationship });
      }
      const items = [...people.values()].map((p) => ({ ...p, lastActive: last.get(p.userId) ?? null }));
      items.sort((a, b) => a.name.localeCompare(b.name));
      await tx.insert(auditEvents).values(audit(c, "view", "contact", null, null, { list: "portal-users", count: items.length }));
      return { items };
    });
    return c.json(body);
  });

  return r;
}
