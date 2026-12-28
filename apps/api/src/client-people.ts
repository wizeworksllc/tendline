// A client's team and contacts (CLIENT-01, CLIENT-05). The team is who works on
// the case besides the BCBA supervisor; leaving it keeps the row as history.
// Contacts are the people the agency may reach about the client. Both name
// people around a client, so every read and change writes an audit event
// (PLAT-03), with no names in its detail.
import { Hono, type Context } from "hono";
import { and, asc, desc, eq, gte, inArray, isNotNull, isNull, ne, sql } from "drizzle-orm";
import { portalLastActive } from "./portal-users.ts";
import { auditEvents, clientContacts, clientTeam, clients, staff, tenantFlags, visits, withTenant, type Db, type Tx } from "@tendline/db";
import {
  CONTACT_RELATIONSHIPS,
  LEGAL_REPRESENTATIVES,
  ROLE_ACCESS,
  type Impact,
  type StaffRole,
  type ClientContact,
  type ClientContacts,
  type ClientTeam,
  type TeamMember,
  tenantFlagOn,
} from "@tendline/contracts";
import { addMember, memberRoleByEmail, removeMember, type Auth } from "@tendline/auth";
import type { EmailAdapter } from "@tendline/adapter-email";
import { mailLanguage, portalInvite, sendMail, type MailBrand } from "@tendline/mail";
import { audit } from "./audit.ts";
import { type Env, fail, UUID, zoneOf } from "./http.ts";
import { dayOf, viewerToday } from "./time.ts";
import { acknowledges, Invalid, parseContact, parseTeamMember } from "./parse.ts";
import { guardAssignment } from "./staff.ts";

const NO_CLIENT = "No individual with that ID";

const shortDay = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

async function clientExists(tx: Tx, id: string) {
  const [row] = await tx.select({ id: clients.id, bcbaId: clients.bcbaId, bcbaName: staff.name }).from(clients).leftJoin(staff, eq(staff.id, clients.bcbaId)).where(eq(clients.id, id));
  return row ?? null;
}

async function teamOf(tx: Tx, clientId: string): Promise<ClientTeam | null> {
  const client = await clientExists(tx, clientId);
  if (!client) return null;
  const rows = await tx
    .select({ m: clientTeam, name: staff.name, title: staff.title })
    .from(clientTeam)
    .innerJoin(staff, eq(staff.id, clientTeam.staffId))
    .where(eq(clientTeam.clientId, clientId))
    // Current members first, then past ones, newest first.
    .orderBy(sql`${clientTeam.endedOn} is not null`, desc(clientTeam.endedOn), asc(clientTeam.startedOn), asc(staff.name));
  const members: TeamMember[] = rows.map((r) => ({
    id: r.m.id,
    staff: { id: r.m.staffId, name: r.name, title: r.title },
    role: r.m.role,
    note: r.m.note,
    startedOn: r.m.startedOn,
    endedOn: r.m.endedOn,
  }));
  return { bcba: client.bcbaId && client.bcbaName ? { id: client.bcbaId, name: client.bcbaName } : null, members };
}

/** `invitedOn` is the agency's day the invite went out: made in SQL, in the agency's time zone. */
const contactOut = (r: typeof clientContacts.$inferSelect, invitedOn: string | null): ClientContact => ({
  id: r.id,
  name: r.name,
  relationship: r.relationship,
  detail: r.detail,
  phone: r.phone,
  email: r.email,
  language: r.language,
  contactBy: r.contactBy,
  releaseExpiresOn: r.releaseExpiresOn,
  portalInvitedOn: r.userId ? invitedOn : null,
  portalLastActive: null,
  houseManager: r.houseManager,
});

/**
 * The contacts a person may see. Those who can change client details, or read
 * every client, see them all. Others (a consultant, the crisis line) see only the
 * people who speak for the client and those with a signed release that has not
 * ended: the agency may not share the client with anyone else.
 */
export function shareableContacts(list: ClientContacts, roles: readonly StaffRole[]): ClientContacts {
  const all = roles.some((r) => {
    const a = ROLE_ACCESS.client_details[r];
    return !!a && (a.can.includes("write") || !a.scope);
  });
  if (all) return list;
  return { ...list, items: list.items.filter((k) => LEGAL_REPRESENTATIVES.includes(k.relationship) || (k.releaseExpiresOn !== null && k.releaseExpiresOn >= list.today)) };
}

export async function contactsOf(tx: Tx, clientId: string): Promise<ClientContacts | null> {
  if (!(await clientExists(tx, clientId))) return null;
  const rows = await tx
    .select({ c: clientContacts, invitedOn: dayOf(clientContacts.portalInvitedAt) })
    .from(clientContacts)
    .where(and(eq(clientContacts.clientId, clientId), isNull(clientContacts.archivedAt)))
    .orderBy(asc(clientContacts.createdAt));
  const [day] = await tx.execute<{ d: string }>(sql`select ${viewerToday} as d`);
  // Those who speak for the client first, in the order of the relationship list.
  const items = rows.map((r) => contactOut(r.c, r.invitedOn)).sort((a, b) => CONTACT_RELATIONSHIPS.indexOf(a.relationship) - CONTACT_RELATIONSHIPS.indexOf(b.relationship));
  return { items, today: day!.d };
}

export interface ClientPeopleOptions {
  /** PLAT-01: without it, portal invites are refused. */
  auth: Auth | undefined;
  email: EmailAdapter;
  /** The agency's portal address, or null when it has none; and the name its email comes from. */
  portal: (c: Context<Env>) => Promise<{ link: string | null; agency: string; brand: MailBrand }>;
}

export function clientPeopleRoutes(db: Db, opts: ClientPeopleOptions) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);

  /**
   * PORTAL-01: after a contact's portal access ends, the person keeps their
   * membership only while another contact row in this agency still lets them in.
   * Counted across the whole agency, not only the clients this staff member sees.
   */
  async function endMembershipIfUnused(tenantId: string, userId: string | null) {
    if (!userId) return;
    const [left] = await withTenant(db, { tenantId }, (tx) =>
      tx
        .select({ n: sql<number>`count(*)::int` })
        .from(clientContacts)
        .where(and(eq(clientContacts.userId, userId), isNull(clientContacts.archivedAt), sql`${clientContacts.portalInvitedAt} is not null`)),
    );
    if (left!.n === 0) await removeMember(db, { tenantId, userId });
  }

  r.get("/clients/:id/team", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NO_CLIENT);
    const body = await inTenant(c, async (tx) => {
      const t = await teamOf(tx, id);
      if (t) await tx.insert(auditEvents).values(audit(c, "view", "team_member", null, id, { count: t.members.length }));
      return t;
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NO_CLIENT);
  });

  // CLIENT-05: add someone to the team. They must be active, and not already on it in that role.
  // STAFF-04: someone missing a required credential is a warning to acknowledge.
  r.post("/clients/:id/team", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NO_CLIENT);
    const raw = await c.req.json().catch(() => null);
    const input = parseTeamMember(raw);
    const body = await inTenant(c, async (tx) => {
      if (!(await clientExists(tx, id))) return null;
      const [person] = await tx.select({ active: staff.active, name: staff.name }).from(staff).where(eq(staff.id, input.staffId));
      if (!person?.active) throw new Invalid("Choose an active staff member");
      const [already] = await tx
        .select({ id: clientTeam.id })
        .from(clientTeam)
        .where(and(eq(clientTeam.clientId, id), eq(clientTeam.staffId, input.staffId), eq(clientTeam.role, input.role), isNull(clientTeam.endedOn)));
      if (already) throw new Invalid(`${person.name} is already on the team in that role`);
      await guardAssignment(tx, input.staffId, acknowledges(raw));
      const [row] = await tx
        .insert(clientTeam)
        .values({ clientId: id, staffId: input.staffId, role: input.role, note: input.note, createdBy: c.var.userId })
        .returning({ id: clientTeam.id });
      await tx.insert(auditEvents).values(audit(c, "create", "team_member", row!.id, id, { role: input.role }));
      return teamOf(tx, id);
    });
    return body ? c.json(body, 201) : fail(c, 404, "NOT_FOUND", NO_CLIENT);
  });

  // CLIENT-05: change what someone does on the case. Their role and dates stay.
  r.patch("/clients/:id/team/:memberId", async (c) => {
    const { id, memberId } = c.req.param();
    if (!UUID.test(id) || !UUID.test(memberId)) return fail(c, 404, "NOT_FOUND", "No team member with that ID");
    const raw = (await c.req.json().catch(() => null)) as { note?: unknown } | null;
    const note = typeof raw?.note === "string" ? raw.note.trim() : null;
    if (note === null || note.length > 120) throw new Invalid("What they do must be 120 characters or fewer");
    const body = await inTenant(c, async (tx) => {
      const [row] = await tx
        .update(clientTeam)
        .set({ note })
        .where(and(eq(clientTeam.id, memberId), eq(clientTeam.clientId, id), isNull(clientTeam.endedOn)))
        .returning({ id: clientTeam.id });
      if (!row) return null;
      await tx.insert(auditEvents).values(audit(c, "update", "team_member", memberId, id, { fields: ["note"] }));
      return teamOf(tx, id);
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", "No current team member with that ID");
  });

  // CLIENT-05: take someone off the team today. The row stays, so the record shows they were on it.
  r.post("/clients/:id/team/:memberId/end", async (c) => {
    const { id, memberId } = c.req.param();
    if (!UUID.test(id) || !UUID.test(memberId)) return fail(c, 404, "NOT_FOUND", "No team member with that ID");
    const body = await inTenant(c, async (tx) => {
      const [row] = await tx
        .update(clientTeam)
        // Someone added today and taken off today was on the team for that day.
        .set({ endedOn: sql`greatest(current_date, ${clientTeam.startedOn})`, endedBy: c.var.userId })
        .where(and(eq(clientTeam.id, memberId), eq(clientTeam.clientId, id), isNull(clientTeam.endedOn)))
        .returning({ id: clientTeam.id });
      if (!row) return null;
      await tx.insert(auditEvents).values(audit(c, "update", "team_member", memberId, id, { ended: true }));
      return teamOf(tx, id);
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", "No current team member with that ID");
  });

  // What taking someone off the team changes, for the confirm (components.md: ConsequenceDialog).
  r.get("/clients/:id/team/:memberId/impact", async (c) => {
    const { id, memberId } = c.req.param();
    if (!UUID.test(id) || !UUID.test(memberId)) return fail(c, 404, "NOT_FOUND", "No team member with that ID");
    const body = await inTenant(c, async (tx): Promise<Impact | null> => {
      const [m] = await tx
        .select({ m: clientTeam, name: staff.name })
        .from(clientTeam)
        .innerJoin(staff, eq(staff.id, clientTeam.staffId))
        .where(and(eq(clientTeam.id, memberId), eq(clientTeam.clientId, id), isNull(clientTeam.endedOn)));
      if (!m) return null;
      const [booked] = await tx
        .select({ n: sql<number>`count(*)::int` })
        .from(visits)
        .where(and(eq(visits.clientId, id), eq(visits.staffId, m.m.staffId), eq(visits.status, "scheduled"), gte(visits.scheduledStart, sql`now()`)));
      const lines: Impact["lines"] = [
        { tone: "main", result: `${m.name} leaves the team today`, detail: `The record keeps that they were on it from ${shortDay(m.m.startedOn)}.` },
      ];
      if (booked!.n > 0) {
        lines.push({
          tone: "resolve",
          result: `${booked!.n} booked ${booked!.n === 1 ? "visit stays" : "visits stay"} with ${m.name}`,
          detail: "Move each one to someone else, or cancel it, from the visit.",
        });
      }
      lines.push({ tone: "none", result: "Nothing else changes", detail: "Their past visits, notes and calls stay on the record." });
      return { lines };
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", "No current team member with that ID");
  });

  // What removing a contact changes, for the confirm.
  r.get("/clients/:id/contacts/:contactId/impact", async (c) => {
    const { id, contactId } = c.req.param();
    if (!UUID.test(id) || !UUID.test(contactId)) return fail(c, 404, "NOT_FOUND", "No contact with that ID");
    const body = await inTenant(c, async (tx): Promise<Impact | null> => {
      const [k] = await tx
        .select()
        .from(clientContacts)
        .where(and(eq(clientContacts.id, contactId), eq(clientContacts.clientId, id), isNull(clientContacts.archivedAt)));
      if (!k) return null;
      await tx.insert(auditEvents).values(audit(c, "view", "contact", contactId, id));
      const lines: Impact["lines"] = [
        { tone: "main", result: `${k.name} is taken off the contacts`, detail: "Staff no longer see them as a way to reach the individual or anyone for them." },
      ];
      if (LEGAL_REPRESENTATIVES.includes(k.relationship)) {
        const [others] = await tx
          .select({ n: sql<number>`count(*)::int` })
          .from(clientContacts)
          .where(
            and(
              eq(clientContacts.clientId, id),
              ne(clientContacts.id, contactId),
              isNull(clientContacts.archivedAt),
              inArray(clientContacts.relationship, [...LEGAL_REPRESENTATIVES]),
            ),
          );
        if (others!.n === 0) {
          lines.push({
            tone: "resolve",
            result: "Nobody left who speaks for the individual",
            detail: "Add the new guardian, parent or conservator before a plan goes out for signature.",
          });
        }
      }
      lines.push({ tone: "none", result: "Nothing else changes", detail: "Past calls, plans and signatures that name them stay as they were." });
      return { lines };
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", "No contact with that ID");
  });

  r.get("/clients/:id/contacts", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NO_CLIENT);
    const body = await inTenant(c, async (tx) => {
      const found = await contactsOf(tx, id);
      const list = found && shareableContacts(found, c.var.roles);
      if (list) {
        // PORTAL-01: when each portal contact last used the portal.
        const users = await tx
          .select({ id: clientContacts.id, userId: clientContacts.userId })
          .from(clientContacts)
          .where(and(eq(clientContacts.clientId, id), isNotNull(clientContacts.userId)));
        const last = await portalLastActive(db, tx, users.map((u) => u.userId!));
        for (const k of list.items) {
          const user = users.find((u) => u.id === k.id)?.userId;
          k.portalLastActive = user ? (last.get(user) ?? null) : null;
        }
      }
      if (list) await tx.insert(auditEvents).values(audit(c, "view", "contact", null, id, { count: list.items.length }));
      return list;
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NO_CLIENT);
  });

  r.post("/clients/:id/contacts", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NO_CLIENT);
    const input = parseContact(await c.req.json().catch(() => null));
    const body = await inTenant(c, async (tx) => {
      if (!(await clientExists(tx, id))) return null;
      const [row] = await tx
        .insert(clientContacts)
        .values({ ...input, clientId: id, createdBy: c.var.userId, updatedBy: c.var.userId })
        .returning({ id: clientContacts.id });
      await tx.insert(auditEvents).values(audit(c, "create", "contact", row!.id, id, { relationship: input.relationship, houseManager: input.houseManager }));
      return contactsOf(tx, id);
    });
    return body ? c.json(body, 201) : fail(c, 404, "NOT_FOUND", NO_CLIENT);
  });

  r.put("/clients/:id/contacts/:contactId", async (c) => {
    const { id, contactId } = c.req.param();
    if (!UUID.test(id) || !UUID.test(contactId)) return fail(c, 404, "NOT_FOUND", "No contact with that ID");
    const input = parseContact(await c.req.json().catch(() => null));
    const body = await inTenant(c, async (tx) => {
      const [before] = await tx.select({ email: clientContacts.email, userId: clientContacts.userId }).from(clientContacts).where(eq(clientContacts.id, contactId));
      if (before?.userId && (before.email ?? "").toLowerCase() !== (input.email ?? "").toLowerCase()) {
        throw new Invalid("Turn off portal access before changing this email. Then invite them again with the new one");
      }
      const [row] = await tx
        .update(clientContacts)
        .set({ ...input, updatedAt: new Date(), updatedBy: c.var.userId })
        .where(and(eq(clientContacts.id, contactId), eq(clientContacts.clientId, id), isNull(clientContacts.archivedAt)))
        .returning({ id: clientContacts.id });
      if (!row) return null;
      await tx.insert(auditEvents).values(audit(c, "update", "contact", contactId, id, { relationship: input.relationship, houseManager: input.houseManager }));
      return contactsOf(tx, id);
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", "No contact with that ID");
  });

  // A removed contact is archived, not deleted: the audit log and old messages still point at it.
  r.post("/clients/:id/contacts/:contactId/archive", async (c) => {
    const { id, contactId } = c.req.param();
    if (!UUID.test(id) || !UUID.test(contactId)) return fail(c, 404, "NOT_FOUND", "No contact with that ID");
    const body = await inTenant(c, async (tx) => {
      const where = and(eq(clientContacts.id, contactId), eq(clientContacts.clientId, id), isNull(clientContacts.archivedAt));
      const [row] = await tx.select({ userId: clientContacts.userId }).from(clientContacts).where(where);
      if (!row) return null;
      // An archived contact cannot use the portal.
      await tx.update(clientContacts).set({ archivedAt: new Date(), portalInvitedAt: null, userId: null, updatedAt: new Date(), updatedBy: c.var.userId }).where(where);
      await tx.insert(auditEvents).values(audit(c, "update", "contact", contactId, id, { archived: true }));
      return { list: await contactsOf(tx, id), userId: row.userId };
    });
    if (!body) return fail(c, 404, "NOT_FOUND", "No contact with that ID");
    await endMembershipIfUnused(c.var.tenantId, body.userId);
    return c.json(body.list);
  });

  // PORTAL-01: let a contact into the family portal. They sign in with a code sent to their email.
  r.post("/clients/:id/contacts/:contactId/portal", async (c) => {
    const { id, contactId } = c.req.param();
    if (!UUID.test(id) || !UUID.test(contactId)) return fail(c, 404, "NOT_FOUND", "No contact with that ID");
    const auth = opts.auth;
    if (!auth) throw new Invalid("Sign-in is not set up on this server, so nobody can be invited");
    const k = await inTenant(c, async (tx) => {
      const [row] = await tx
        .select()
        .from(clientContacts)
        .where(and(eq(clientContacts.id, contactId), eq(clientContacts.clientId, id), isNull(clientContacts.archivedAt)));
      return row ?? null;
    });
    if (!k) return fail(c, 404, "NOT_FOUND", "No contact with that ID");
    if (k.userId && k.portalInvitedAt) throw new Invalid(`${k.name} can already use the portal`);
    if (!k.email) throw new Invalid(`Add an email for ${k.name} first. The portal sends their sign-in code there`);
    // TEN-08: Tendline switches the facility portal on or off for the agency.
    if (k.relationship === "facility" && !tenantFlagOn(await tenantFlags(db, c.var.tenantId), "facility_portal")) {
      throw new Invalid("The portal is not open to facilities at this agency. Tendline support can turn it on");
    }
    const { link, brand } = await opts.portal(c);
    if (!link) throw new Invalid("This agency has no portal address yet");
    // One membership per person per agency: a staff member's email never becomes a portal sign-in.
    if ((await memberRoleByEmail(db, { tenantId: c.var.tenantId, email: k.email })) === "staff") {
      throw new Invalid(`${k.email} belongs to a staff member here. Use a different email for the portal`);
    }
    const userId = await addMember(auth, db, { tenantId: c.var.tenantId, email: k.email, name: k.name, role: "portal" });
    const body = await inTenant(c, async (tx) => {
      await tx
        .update(clientContacts)
        .set({ userId, portalInvitedAt: new Date(), updatedAt: new Date(), updatedBy: c.var.userId })
        .where(eq(clientContacts.id, contactId));
      await tx.insert(auditEvents).values(audit(c, "share", "contact", contactId, id, { portal: true }));
      return contactsOf(tx, id);
    });
    // The email names no client: only the agency and where to sign in (PLAT-10).
    await sendMail(opts.email, portalInvite, { name: k.name, link }, { to: k.email, brand, language: mailLanguage(k.language) });
    return c.json(body);
  });

  // PORTAL-01: end a contact's portal access now. Their open sessions end when nothing else lets them in.
  r.delete("/clients/:id/contacts/:contactId/portal", async (c) => {
    const { id, contactId } = c.req.param();
    if (!UUID.test(id) || !UUID.test(contactId)) return fail(c, 404, "NOT_FOUND", "No contact with that ID");
    const body = await inTenant(c, async (tx) => {
      const [k] = await tx
        .select({ userId: clientContacts.userId })
        .from(clientContacts)
        .where(and(eq(clientContacts.id, contactId), eq(clientContacts.clientId, id), isNull(clientContacts.archivedAt)));
      if (!k) return null;
      await tx
        .update(clientContacts)
        .set({ userId: null, portalInvitedAt: null, updatedAt: new Date(), updatedBy: c.var.userId })
        .where(eq(clientContacts.id, contactId));
      await tx.insert(auditEvents).values(audit(c, "update", "contact", contactId, id, { portal: false }));
      return { list: await contactsOf(tx, id), userId: k.userId };
    });
    if (!body) return fail(c, 404, "NOT_FOUND", "No contact with that ID");
    await endMembershipIfUnused(c.var.tenantId, body.userId);
    return c.json(body.list);
  });

  return r;
}
