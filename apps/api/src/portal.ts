// The family and facility portal's API (PORTAL-01 to PORTAL-03, PORTAL-05).
// Served only on the agency's portal address. The person is a Better Auth
// user with a portal membership; what they see comes from the contact rows
// that name them, never from anything the browser sends. Every query runs as
// a portal session (withTenant portal), so row-level security limits it to
// their clients, the files staff shared, and plans sent to sign or final
// (0035_portal.sql). Reads and signatures write audit rows as the portal user.
// Training (PORTAL-04) is the courses staff assigned to this person.
import { Hono, type Context } from "hono";
import type { AgencyArt } from "@tendline/documents";
import { and, asc, desc, eq, inArray, isNotNull, isNull, ne, sql, type SQL } from "drizzle-orm";
import {
  auditEvents,
  clientContacts,
  clients,
  clientTeam,
  documents,
  facilities,
  facilityShifts,
  getPublicBranding,
  planChangeRequests,
  planSigners,
  plans,
  resolveTenant,
  staff,
  tenantFlags,
  visits,
  withTenant,
  type Db,
  type Tx,
  sessionInUse,
} from "@tendline/db";
import type { Auth } from "@tendline/auth";
import type { StorageAdapter } from "@tendline/adapter-storage";
import {
  LANG_HEADER,
  type AuditEntity,
  type PortalOnShift,
  type PortalRoster,
  type PortalShiftInput,
  type ContentAudience,
  type ContentPage,
  type ContentShelf,
  HOUSE_TRAINING_STATES,
  type HouseTrainingState,
  type Localized,
  type PortalHouseTraining,
  type PortalContentConfirmed,
  type ContactRelationship,
  type PlanContent,
  type PlanRow,
  type PlanSectionTemplate,
  type PlanSectionValue,
  type PlanStep,
  type PortalClient,
  type PortalDocument,
  type PortalDocuments,
  type PortalHome,
  type PortalMe,
  type PortalPastVisit,
  type PortalPlan,
  type PortalPlanChange,
  type PortalLessonResult,
  type PortalTeamMember,
  type PortalToSign,
  PLAN_IN_USE_TYPES,
  PLAN_REPORT_KIND,
  PLAN_TYPES,
  PORTAL_PAST_VISIT_STATUSES,
  PORTAL_ROSTER_MAX_DAYS,
  PORTAL_TEAM_ROLES,
  type PortalTraining,
  type PortalVisit,
  type VisitRole,
  tenantFlagOn,
} from "@tendline/contracts";
import { fail, UUID, zoneOf } from "./http.ts";
import { liveSql, pageOf, shelfOf } from "./content.ts";
import { mediaOf, sendMedia } from "./content-media.ts";
import { portalLastActive } from "./portal-users.ts";
import { initialsOf } from "./reports.ts";
import { familyGoalsOf } from "./goals.ts";

import { Invalid, parsePortalChange, parsePortalShift, parsePortalSign } from "./parse.ts";
import { finalizeIfSigned, planPdfFrom } from "./plans.ts";
import { addDays, atTime, dayOf, dayStart, local, mondayOf, split, viewerToday } from "./time.ts";
import { captionsResponse, firstPart, lessonFileResponse, pictureResponse } from "./course-files.ts";
import { certificateOf, certificateResponse, hasTraining, learnerCourses, lessonDone, openLesson, parseAnswers, type Learner } from "./training.ts";

/** One contact row that lets this person in. */
interface MyContact {
  id: string;
  clientId: string;
  relationship: ContactRelationship;
  name: string;
  language: string;
  /** PORTAL-04: a facility contact marked house manager by agency staff. */
  houseManager: boolean;
}

export type PortalEnv = {
  Variables: {
    tenantId: string;
    /** The Better Auth user. Audit rows name them as the actor. */
    portalUserId: string;
    email: string;
    contacts: MyContact[];
  };
};

export interface PortalOptions {
  auth: Auth | undefined;
  storage: StorageAdapter;
  hostOf: (c: Context) => string;
  /** PLAT-01 automatic logoff: minutes without use before a portal session ends. */
  idleMinutes: number;
  /** TEN-03, WEB-08: the agency's images and colour for its PDFs. */
  art: (c: Context, tx: Tx) => Promise<AgencyArt>;
}

const day = dayOf;
const NO_PLAN = "No document with that ID";
const NO_LESSON = "No lesson with that ID";
const NO_CERTIFICATE = "No certificate: the course is not finished";

/**
 * A section's items as words, to say which were added or taken out between
 * versions: list items, step titles, or "label: detail" rows. Free text has none.
 */
function itemsOf(s: PlanSectionTemplate, v: PlanSectionValue | undefined): string[] {
  if (!Array.isArray(v)) return [];
  if (s.kind === "steps") return (v as PlanStep[]).map((x) => x.title);
  if (s.kind === "rows") return (v as PlanRow[]).map((x) => (x.detail ? `${x.label}: ${x.detail}` : x.label));
  return v as string[];
}

/** The role a family sees for a visit's staff member: the first clinical one they hold. */
const visitRole = (roles: readonly string[]): VisitRole => (["bcba", "consultant", "crisis"] as const).find((r) => roles.includes(r)) ?? "staff";

/** How many visits that happened the family home shows. */
const RECENT_VISITS = 5;

/**
 * D-67: how the portal names a client to this contact, on every screen. A family member or guardian
 * knows their child, so they see the full name. A facility contact gets initials, "A.S.", because
 * shift staff share the screen. The portal shows this name as it is and never shortens it again.
 */
const portalName = (relationship: string, first: string, last: string) => (relationship === "facility" ? initialsOf(first, last) : `${first} ${last}`);

export function portalRoutes(db: Db, opts: PortalOptions) {
  const r = new Hono<PortalEnv>();

  // Every portal request: the agency's portal address, a session made there, and at least one open contact row.
  r.use("/*", async (c, next) => {
    const tenant = await resolveTenant(db, opts.hostOf(c));
    if (!tenant || tenant.domainKind !== "portal" || !["onboarding", "active"].includes(tenant.tenantStatus)) {
      return fail(c, 404, "UNKNOWN_HOST", "Not found");
    }
    const found = opts.auth ? await opts.auth.api.getSession({ headers: c.req.raw.headers }).catch(() => null) : null;
    if (!found || found.session.activeOrganizationId !== tenant.tenantId) return fail(c, 401, "AUTH_REQUIRED", "Sign in required");
    // PLAT-01 automatic logoff: a portal session unused for the idle limit is ended.
    if (!(await sessionInUse(db, found.session.id, opts.idleMinutes, "portal"))) return fail(c, 401, "SIGNED_OUT_IDLE", `Signed out after ${opts.idleMinutes} minutes without use. Sign in again`);
    const rows = await withTenant(db, { tenantId: tenant.tenantId }, (tx) =>
      tx
        .select({ id: clientContacts.id, clientId: clientContacts.clientId, relationship: clientContacts.relationship, name: clientContacts.name, language: clientContacts.language, houseManager: clientContacts.houseManager })
        .from(clientContacts)
        .where(and(eq(clientContacts.userId, found.user.id), isNull(clientContacts.archivedAt), sql`${clientContacts.portalInvitedAt} is not null`))
        .orderBy(asc(clientContacts.createdAt)),
    );
    // TEN-08: with the agency's facility portal switched off, a facility contact row lets nobody in.
    const facilityShut = rows.some((k) => k.relationship === "facility") && !tenantFlagOn(await tenantFlags(db, tenant.tenantId), "facility_portal");
    const open = facilityShut ? rows.filter((k) => k.relationship !== "facility") : rows;
    if (!open.length) return fail(c, 403, "NO_ACCESS", "Your portal access has ended. Call the office if you think this is a mistake");
    c.set("tenantId", tenant.tenantId);
    c.set("portalUserId", found.user.id);
    c.set("email", found.user.email);
    c.set("contacts", open);
    await next();
  });

  const asPortal = <T>(c: Context<PortalEnv>, fn: (tx: Tx) => Promise<T>) =>
    withTenant(db, { tenantId: c.var.tenantId, zone: zoneOf(c), portal: { userId: c.var.portalUserId, clientIds: [...new Set(c.var.contacts.map((k) => k.clientId))] } }, fn);

  const auditRow = (
    c: Context<PortalEnv>,
    action: "view" | "update" | "sign" | "export",
    entity: AuditEntity,
    entityId: string | null,
    clientId: string | null,
    detail: Record<string, unknown> = {},
  ): typeof auditEvents.$inferInsert => ({ actorType: "portal", actorId: c.var.portalUserId, action, entity, entityId, clientId, detail });

  /** Their clients, named the portal's way (D-67: full name for family, "A.S." for a facility), in the order they were added. */
  async function myClients(c: Context<PortalEnv>, tx: Tx): Promise<Map<string, PortalClient>> {
    const ids = [...new Set(c.var.contacts.map((k) => k.clientId))];
    const rows = await tx.select({ id: clients.id, first: clients.firstName, preferred: clients.preferredName, last: clients.lastName }).from(clients).where(inArray(clients.id, ids));
    const out = new Map<string, PortalClient>();
    for (const k of c.var.contacts) {
      const row = rows.find((x) => x.id === k.clientId);
      if (row && !out.has(row.id)) out.set(row.id, { id: row.id, name: portalName(k.relationship, row.preferred ?? row.first, row.last), relationship: k.relationship });
    }
    return out;
  }

  const myContactIds = (c: Context<PortalEnv>) => c.var.contacts.map((k) => k.id);

  /** D-40: the portal's language for this request: the person's choice, which the portal sends, else their contact record's. */
  const langOf = (c: Context<PortalEnv>): "en" | "es" => {
    const chosen = c.req.header(LANG_HEADER);
    if (chosen === "en" || chosen === "es") return chosen;
    return c.var.contacts[0]?.language === "es" ? "es" : "en";
  };
  /** A plan's name in the reader's language, when its template had one. */
  const titleIn = (c: Context<PortalEnv>) => (langOf(c) === "es" ? sql<string>`coalesce(${plans.titleEs}, ${plans.title})` : plans.title);
  /** A section's heading and hint in the reader's language, when the template had them. */
  const sectionIn = (lang: "en" | "es") => (s: PlanSectionTemplate): PlanSectionTemplate => {
    const { es, ...rest } = s;
    return lang === "es" && es ? { ...rest, title: es.title, ...(es.hint ? { hint: es.hint } : {}) } : rest;
  };
  /** This person as a learner: their contact rows and their clients. */
  const learner = async (c: Context<PortalEnv>, tx: Tx): Promise<Learner> => ({ contactIds: myContactIds(c), clients: await myClients(c, tx) });

  function meOf(c: Context<PortalEnv>, list: Map<string, PortalClient>, training: boolean, toSign: number): PortalMe {
    const first = c.var.contacts[0]!;
    return {
      name: first.name,
      email: c.var.email,
      language: first.language === "en" || first.language === "es" ? first.language : null,
      clients: [...list.values()],
      facility: c.var.contacts.some((k) => k.relationship === "facility"),
      training,
      houseManager: c.var.contacts.some((k) => k.houseManager),
      toSign,
    };
  }

  /**
   * PORTAL-04: for a house manager, the facility staff's training on the residents they manage. The portal
   * session can read only its own contact rows, so this reads in the agency's own scope, as the sign-in
   * check above does, and only for the residents this person's own rows say they manage. Everyone else: null.
   */
  async function houseTrainingOf(c: Context<PortalEnv>): Promise<PortalHouseTraining | null> {
    const managed = [...new Set(c.var.contacts.filter((k) => k.houseManager && k.relationship === "facility").map((k) => k.clientId))];
    if (!managed.length) return null;
    return withTenant(db, { tenantId: c.var.tenantId, zone: zoneOf(c) }, async (tx) => {
      const rows = await tx.execute<{ contact_id: string; name: string; user_id: string | null; email: string | null; course_id: string | null; title: Localized | null; done: boolean; started: boolean }>(sql`
        select k.id as contact_id, k.name, k.user_id, lower(k.email) as email, co.id as course_id, co.title,
          e.completed_at is not null as done,
          exists (select 1 from app.lesson_completions l where l.enrollment_id = e.id) as started
        from app.client_contacts k
        left join app.course_enrollments e on e.contact_id = k.id and e.client_id = k.client_id and e.ended_at is null
        left join app.courses co on co.id = e.course_id and co.archived_at is null
        where k.client_id = any(${`{${managed.join(",")}}`}::uuid[]) and k.relationship = 'facility' and k.archived_at is null
        order by k.created_at, k.id`);
      // One person per portal sign-in, else per email, else per contact row.
      const people = new Map<string, { name: string; userId: string | null; courses: Map<string, HouseTrainingState> }>();
      const titles = new Map<string, Localized>();
      for (const r of rows) {
        const key = r.user_id ?? r.email ?? r.contact_id;
        const p = people.get(key) ?? { name: r.name, userId: r.user_id, courses: new Map() };
        people.set(key, p);
        if (!r.course_id) continue;
        titles.set(r.course_id, r.title!);
        const state: HouseTrainingState = r.done ? "done" : r.started ? "started" : "not_started";
        const had = p.courses.get(r.course_id);
        // The same course on two residents counts once, by its furthest state.
        if (!had || HOUSE_TRAINING_STATES.indexOf(state) < HOUSE_TRAINING_STATES.indexOf(had)) p.courses.set(r.course_id, state);
      }
      const userIds = [...people.values()].map((p) => p.userId).filter((u): u is string => !!u);
      const last = await portalLastActive(db, tx, userIds);
      const [z] = await tx.execute<{ z: string }>(sql`select app.viewer_zone() as z`);
      const dayIn = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: z!.z });
      const courses = [...titles].map(([id, title]) => {
        const holders = [...people.values()].filter((p) => p.courses.has(id));
        return { id, title, done: holders.filter((p) => p.courses.get(id) === "done").length, total: holders.length };
      });
      return {
        courses,
        people: [...people.values()]
          .sort((a, b) => a.name.localeCompare(b.name))
          .map((p) => ({ name: p.name, lastIn: p.userId && last.has(p.userId) ? dayIn(last.get(p.userId)!) : null, courses: [...p.courses].map(([courseId, state]) => ({ courseId, state })) })),
      };
    });
  }

  /** PORTAL-04: read in the agency's own scope, after the checks below say what this person may see. */
  const agencyScope = <T>(c: Context<PortalEnv>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, zone: zoneOf(c) }, fn);

  /** PORTAL-04: the residents this person's own rows say they manage, and those residents' facilities. */
  async function managedOf(c: Context<PortalEnv>, tx: Tx) {
    const managers = c.var.contacts.filter((k) => k.houseManager && k.relationship === "facility");
    const clientIds = [...new Set(managers.map((k) => k.clientId))];
    const places = clientIds.length
      ? await tx
          .selectDistinct({ id: facilities.id, name: facilities.name })
          .from(clients)
          .innerJoin(facilities, eq(facilities.id, clients.facilityId))
          .where(inArray(clients.id, clientIds))
          .orderBy(asc(facilities.name))
      : [];
    return { manager: managers[0]?.id ?? null, clientIds, places };
  }

  /** PORTAL-02: the facilities a facility contact's residents live in, with how many each. Read in the agency's scope, from this person's own rows. */
  async function homesOf(c: Context<PortalEnv>, tx: Tx): Promise<PortalHome["homes"]> {
    const clientIds = [...new Set(c.var.contacts.filter((k) => k.relationship === "facility").map((k) => k.clientId))];
    if (!clientIds.length) return [];
    return tx
      .select({ id: facilities.id, name: facilities.name, residents: sql<number>`count(*)::int` })
      .from(clients)
      .innerJoin(facilities, eq(facilities.id, clients.facilityId))
      .where(inArray(clients.id, clientIds))
      .groupBy(facilities.id, facilities.name)
      .orderBy(asc(facilities.name));
  }

  /** PORTAL-04: the facility staff on those residents, once each, by sign-in, else email, else row; and which person each row is. */
  async function facilityPeople(tx: Tx, clientIds: string[]) {
    const rows = clientIds.length
      ? await tx
          .select({ id: clientContacts.id, name: clientContacts.name, userId: clientContacts.userId, email: sql<string | null>`lower(${clientContacts.email})` })
          .from(clientContacts)
          .where(and(inArray(clientContacts.clientId, clientIds), eq(clientContacts.relationship, "facility"), isNull(clientContacts.archivedAt)))
          .orderBy(asc(clientContacts.createdAt), asc(clientContacts.id))
      : [];
    const byKey = new Map<string, { id: string; name: string }>();
    const personOf = new Map<string, string>();
    for (const r of rows) {
      const key = r.userId ?? r.email ?? r.id;
      const person = byKey.get(key) ?? { id: r.id, name: r.name };
      byKey.set(key, person);
      personOf.set(r.id, person.id);
    }
    return { people: [...byKey.values()].sort((a, b) => a.name.localeCompare(b.name)), personOf };
  }

  /**
   * PORTAL-04: the Monday-to-Sunday week of the roster holding a day (today when none), or with `days` that many days
   * from `from` itself (the Month, Day and List views), and who is on now. Null for anyone who is not a house manager.
   */
  async function rosterOf(c: Context<PortalEnv>, tx: Tx, from: string | null, days?: number): Promise<PortalRoster | null> {
    const { clientIds, places } = await managedOf(c, tx);
    if (!places.length) return null;
    const { people, personOf } = await facilityPeople(tx, clientIds);
    const [t] = await tx.execute<{ d: string }>(sql`select app.viewer_today()::text as d`);
    const today = t!.d;
    const start = days && from ? from : mondayOf(from ?? today);
    const count = days && from ? days : 7;
    const shiftRows = (where: SQL) =>
      tx
        .select({ id: facilityShifts.id, contactId: facilityShifts.contactId, name: clientContacts.name, facilityId: facilityShifts.facilityId, start: local(facilityShifts.startsAt), end: local(facilityShifts.endsAt) })
        .from(facilityShifts)
        .innerJoin(clientContacts, eq(clientContacts.id, facilityShifts.contactId))
        .where(and(inArray(facilityShifts.facilityId, places.map((p) => p.id)), where))
        .orderBy(asc(facilityShifts.startsAt), asc(clientContacts.name));
    const shown = await shiftRows(sql`${facilityShifts.endsAt} > ${dayStart(start)} and ${facilityShifts.startsAt} < ${dayStart(start, count)}`);
    const now = await shiftRows(sql`${facilityShifts.startsAt} <= now() and ${facilityShifts.endsAt} > now()`);
    // A person who left keeps their name on past shifts.
    const nameOf = (r: { contactId: string; name: string }) => people.find((p) => p.id === personOf.get(r.contactId))?.name ?? r.name;
    const onNow: PortalOnShift[] = [];
    for (const r of now) if (!onNow.some((x) => x.name === nameOf(r))) onNow.push({ name: nameOf(r), until: split(r.end)! });
    return {
      facilities: places,
      people,
      from: start,
      days: Array.from({ length: count }, (_, i) => addDays(start, i)),
      shifts: shown.map((r) => ({ id: r.id, personId: personOf.get(r.contactId) ?? r.contactId, name: nameOf(r), facilityId: r.facilityId, start: split(r.start)!, end: split(r.end)! })),
      onNow,
      today,
    };
  }

  /** Plan versions with a signature this person still owes. */
  async function toSignOf(c: Context<PortalEnv>, tx: Tx, list: Map<string, PortalClient>): Promise<PortalToSign[]> {
    const rows = await tx
      .select({ planId: plans.id, title: titleIn(c), version: plans.version, clientId: plans.clientId, sentOn: day(plans.sentAt), signBy: plans.signBy, bcba: staff.name })
      .from(planSigners)
      .innerJoin(plans, eq(plans.id, planSigners.planId))
      .innerJoin(clients, eq(clients.id, plans.clientId))
      .leftJoin(staff, eq(staff.id, clients.bcbaId))
      .where(
        and(
          inArray(planSigners.contactId, c.var.contacts.map((k) => k.id)),
          isNull(planSigners.signedOn),
          eq(plans.status, "signing"),
        ),
      )
      .orderBy(asc(plans.sentAt));
    return rows
      .filter((x) => list.has(x.clientId))
      .map((x) => ({ planId: x.planId, title: x.title, version: x.version, client: list.get(x.clientId)!, sentOn: x.sentOn ?? "", requestedBy: x.bcba, signBy: x.signBy }));
  }

  /** PORTAL-02: a family's last visits that happened, newest first: the day, who came and how long. */
  async function recentVisitsOf(tx: Tx, ids: string[]): Promise<PortalPastVisit[]> {
    const rows = await tx
      .select({
        clientId: visits.clientId,
        start: local(visits.checkInAt),
        name: staff.name,
        // D-26: a length from the two stored moments, never from clock readings.
        minutes: sql<number>`round(extract(epoch from (${visits.checkOutAt} - ${visits.checkInAt})) / 60)::int`,
      })
      .from(visits)
      .innerJoin(staff, eq(staff.id, visits.staffId))
      .where(and(inArray(visits.clientId, ids), inArray(visits.status, [...PORTAL_PAST_VISIT_STATUSES]), isNotNull(visits.checkInAt), isNotNull(visits.checkOutAt)))
      .orderBy(desc(visits.checkInAt))
      .limit(RECENT_VISITS);
    return rows.map((v) => ({ clientId: v.clientId, day: split(v.start)!.day, staff: v.name, minutes: v.minutes }));
  }

  /** PORTAL-02: each client's BCBA supervisor and the people on their team now. Names and roles only. */
  async function teamOf(tx: Tx, ids: string[]): Promise<PortalTeamMember[]> {
    const supervisors = await tx
      .select({ clientId: clients.id, staffId: staff.id, name: staff.name, form: staff.titleForm })
      .from(clients)
      .innerJoin(staff, eq(staff.id, clients.bcbaId))
      .where(and(inArray(clients.id, ids), eq(staff.active, true)));
    const team = await tx
      .select({ clientId: clientTeam.clientId, staffId: clientTeam.staffId, name: staff.name, form: staff.titleForm, role: clientTeam.role })
      .from(clientTeam)
      .innerJoin(staff, eq(staff.id, clientTeam.staffId))
      .where(and(inArray(clientTeam.clientId, ids), isNull(clientTeam.endedOn), eq(staff.active, true)));
    const all = [...team, ...supervisors.map((m) => ({ ...m, role: "supervisor" as const }))].sort((a, b) => ids.indexOf(a.clientId) - ids.indexOf(b.clientId) || PORTAL_TEAM_ROLES.indexOf(a.role) - PORTAL_TEAM_ROLES.indexOf(b.role) || a.name.localeCompare(b.name));
    // One line per person and client: their first role in the order above.
    const seen = new Set<string>();
    return all
      .filter((m) => {
        const key = `${m.clientId} ${m.staffId}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .map((m): PortalTeamMember => ({ clientId: m.clientId, name: m.name, role: m.role, form: m.form }));
  }

  // PLAT-01 automatic logoff: the browser says the person is still working (typing, scrolling) between page loads. The sign-in check has already marked the session used.
  r.post("/still-here", (c) => c.body(null, 204));

  r.get("/me", async (c) =>
    c.json(
      await asPortal(c, async (tx) => {
        const list = await myClients(c, tx);
        return meOf(c, list, await hasTraining(tx, { contactIds: myContactIds(c), clients: new Map() }), (await toSignOf(c, tx, list)).length);
      }),
    ),
  );

  r.get("/home", async (c) => {
    const body = await asPortal(c, async (tx): Promise<PortalHome> => {
      const list = await myClients(c, tx);
      const ids = [...list.keys()];
      const next = await tx
        .selectDistinctOn([visits.clientId], { clientId: visits.clientId, start: local(visits.scheduledStart), name: staff.name, roles: staff.roles, form: staff.titleForm, place: visits.locationType })
        .from(visits)
        .innerJoin(staff, eq(staff.id, visits.staffId))
        .where(and(inArray(visits.clientId, ids), eq(visits.status, "scheduled"), sql`${visits.scheduledStart} > now()`))
        .orderBy(visits.clientId, asc(visits.scheduledStart));
      // PORTAL-02: the plans in use, never an assessment or progress report; the most important kind first.
      const finals = (
        await tx
          .select({ clientId: plans.clientId, planId: plans.id, type: plans.type, title: titleIn(c), version: plans.version, finalOn: day(plans.finalAt) })
          .from(plans)
          .where(and(inArray(plans.clientId, ids), eq(plans.status, "final"), inArray(plans.type, [...PLAN_IN_USE_TYPES])))
          .orderBy(desc(plans.finalAt), asc(plans.title))
      ).sort((a, b) => PLAN_TYPES.indexOf(a.type) - PLAN_TYPES.indexOf(b.type));
      const [t] = await tx.execute<{ d: string }>(sql`select ${viewerToday} as d`);
      const nextVisits: PortalVisit[] = next
        .map((v) => ({ clientId: v.clientId, start: split(v.start)!, staff: { name: v.name, role: visitRole(v.roles), form: v.form }, place: v.place }))
        .sort((a, b) => `${a.start.day}T${a.start.time}`.localeCompare(`${b.start.day}T${b.start.time}`));
      const training = await learnerCourses(tx, { contactIds: myContactIds(c), clients: list });
      const toSign = await toSignOf(c, tx, list);
      const me = meOf(c, list, training.length > 0, toSign.length);
      // PLAT-03: visits, plans and the team of each person they speak for.
      if (ids.length) await tx.insert(auditEvents).values(ids.map((id) => auditRow(c, "view", "client", id, id, { list: "portal_home" })));
      return {
        me,
        toSign,
        nextVisits,
        // A facility's home is its residents; their visits and teams are not the house's to read.
        recentVisits: me.facility ? [] : await recentVisitsOf(tx, ids),
        team: me.facility ? [] : await teamOf(tx, ids),
        plans: finals.map((p) => ({ clientId: p.clientId, planId: p.planId, title: p.title, version: p.version, finalOn: p.finalOn ?? "" })),
        homes: [],
        today: t!.d,
        training,
        houseTraining: null,
        onShift: null,
      };
    });
    body.homes = await agencyScope(c, (tx) => homesOf(c, tx));
    body.houseTraining = await houseTrainingOf(c);
    body.onShift = (await agencyScope(c, (tx) => rosterOf(c, tx, null)))?.onNow ?? null;
    return c.json(body);
  });

  // GOAL-06 (D-87): the goals of the clients this person speaks for as family, with each visit's value.
  // A facility contact gets none (row-level security, 0165, says the same). Each read is audited per client.
  r.get("/goals", async (c) => {
    const family = [...new Set(c.var.contacts.filter((k) => k.relationship !== "facility").map((k) => k.clientId))];
    if (!family.length) return fail(c, 403, "NOT_FAMILY", "Goals are shown to a client's family only");
    const body = await asPortal(c, async (tx) => {
      const goals = await familyGoalsOf(tx, family);
      await tx.insert(auditEvents).values(family.map((id) => auditRow(c, "view", "goal", null, id, { goals: goals.items.filter((g) => g.clientId === id).length })));
      return goals;
    });
    return c.json(body);
  });

  // PORTAL-04: the house manager's shift roster. Anyone else gets 403.
  const NOT_MANAGER = "Only a house manager keeps the shift roster";
  r.get("/shifts", async (c) => {
    const from = c.req.query("from");
    const to = c.req.query("to");
    const DAY = /^\d{4}-\d{2}-\d{2}$/;
    if (from !== undefined && !DAY.test(from)) return fail(c, 400, "VALIDATION", "from must be a date written YYYY-MM-DD");
    // A range (the Month, Day and List views): from and to both, in order, at most six weeks.
    let days: number | undefined;
    if (to !== undefined) {
      if (!DAY.test(to) || from === undefined) return fail(c, 400, "VALIDATION", "to needs from, both dates written YYYY-MM-DD");
      days = Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1;
      if (!(days >= 1)) return fail(c, 400, "VALIDATION", "to must be on or after from");
      if (days > PORTAL_ROSTER_MAX_DAYS) return fail(c, 400, "VALIDATION", `A range is at most ${PORTAL_ROSTER_MAX_DAYS} days`);
    }
    const roster = await agencyScope(c, (tx) => rosterOf(c, tx, from ?? null, days));
    return roster ? c.json(roster) : fail(c, 403, "NOT_HOUSE_MANAGER", NOT_MANAGER);
  });

  /**
   * PORTAL-04: checks a shift a house manager sends, for adding or changing one: one of their facilities, someone on
   * their staff list, and no other shift for that person at that time (`except` is the shift being changed).
   * The worker's contact row; null for anyone who is not a house manager.
   */
  async function shiftCheck(c: Context<PortalEnv>, tx: Tx, input: PortalShiftInput, except: string | null) {
    const { manager, clientIds, places } = await managedOf(c, tx);
    if (!manager || !places.length) return null;
    if (!places.some((p) => p.id === input.facilityId)) throw new Invalid("Pick one of your facilities");
    const { personOf } = await facilityPeople(tx, clientIds);
    const person = personOf.get(input.personId);
    if (!person) throw new Invalid("Pick someone on your staff list");
    // One person, one shift at a time, across all their contact rows.
    const rows = [...personOf].filter(([, p]) => p === person).map(([k]) => k);
    const [clash] = await tx
      .select({ id: facilityShifts.id })
      .from(facilityShifts)
      .where(
        and(
          inArray(facilityShifts.contactId, rows),
          except ? ne(facilityShifts.id, except) : undefined,
          sql`${facilityShifts.endsAt} > ${atTime(input.start)} and ${facilityShifts.startsAt} < ${atTime(input.end)}`,
        ),
      );
    if (clash) throw new Invalid("This person already has a shift at that time");
    return { manager, person, places };
  }

  r.post("/shifts", async (c) => {
    const input = parsePortalShift(await c.req.json().catch(() => null));
    const roster = await agencyScope(c, async (tx) => {
      const ok = await shiftCheck(c, tx, input, null);
      if (!ok) return null;
      const [row] = await tx
        .insert(facilityShifts)
        .values({ facilityId: input.facilityId, contactId: ok.person, startsAt: atTime(input.start), endsAt: atTime(input.end), createdByContact: ok.manager })
        .returning({ id: facilityShifts.id });
      // Who works when is the facility's business: the audit row names the shift only.
      await tx.insert(auditEvents).values(auditRow(c, "update", "facility", input.facilityId, null, { shift: "added", id: row!.id }));
      return rosterOf(c, tx, input.start.day);
    });
    return roster ? c.json(roster) : fail(c, 403, "NOT_HOUSE_MANAGER", NOT_MANAGER);
  });

  // Changes who, where and when; only a shift at one of the house manager's own facilities.
  r.put("/shifts/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", "Not found");
    const input = parsePortalShift(await c.req.json().catch(() => null));
    const out = await agencyScope(c, async (tx) => {
      const ok = await shiftCheck(c, tx, input, id);
      if (!ok) return "forbidden" as const;
      const [row] = await tx
        .update(facilityShifts)
        .set({ facilityId: input.facilityId, contactId: ok.person, startsAt: atTime(input.start), endsAt: atTime(input.end) })
        .where(and(eq(facilityShifts.id, id), inArray(facilityShifts.facilityId, ok.places.map((p) => p.id))))
        .returning({ id: facilityShifts.id });
      if (!row) return null;
      await tx.insert(auditEvents).values(auditRow(c, "update", "facility", input.facilityId, null, { shift: "changed", id }));
      return rosterOf(c, tx, input.start.day);
    });
    if (out === "forbidden") return fail(c, 403, "NOT_HOUSE_MANAGER", NOT_MANAGER);
    return out ? c.json(out) : fail(c, 404, "NOT_FOUND", "Not found");
  });

  r.delete("/shifts/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", "Not found");
    const out = await agencyScope(c, async (tx) => {
      const { places } = await managedOf(c, tx);
      if (!places.length) return "forbidden" as const;
      const [gone] = await tx
        .delete(facilityShifts)
        .where(and(eq(facilityShifts.id, id), inArray(facilityShifts.facilityId, places.map((p) => p.id))))
        .returning({ facilityId: facilityShifts.facilityId, day: dayOf(facilityShifts.startsAt) });
      if (!gone) return null;
      await tx.insert(auditEvents).values(auditRow(c, "update", "facility", gone.facilityId, null, { shift: "removed", id }));
      return rosterOf(c, tx, gone.day);
    });
    if (out === "forbidden") return fail(c, 403, "NOT_HOUSE_MANAGER", NOT_MANAGER);
    return out ? c.json(out) : fail(c, 404, "NOT_FOUND", "Not found");
  });

  r.get("/documents", async (c) => {
    const body = await asPortal(c, async (tx): Promise<PortalDocuments> => {
      const list = await myClients(c, tx);
      const ids = [...list.keys()];
      const owed = new Set((await toSignOf(c, tx, list)).map((x) => x.planId));
      // Plans sent to sign or final (row-level security also lets a portal session see a superseded one, so it can
      // make one superseded when it signs last); row-level security limits files to those shared.
      const planRows = await tx
        .select({ id: plans.id, type: plans.type, title: titleIn(c), version: plans.version, status: plans.status, clientId: plans.clientId, sentOn: day(plans.sentAt), finalOn: day(plans.finalAt) })
        .from(plans)
        .where(and(inArray(plans.clientId, ids), inArray(plans.status, ["signing", "final"])));
      const fileRows = await tx
        .select({ id: documents.id, title: documents.title, kind: documents.kind, clientId: documents.clientId, sizeBytes: documents.sizeBytes, contentType: documents.contentType, on: day(documents.uploadedAt) })
        .from(documents)
        .where(inArray(documents.clientId, ids));
      if (ids.length) await tx.insert(auditEvents).values(ids.map((id) => auditRow(c, "view", "document", null, id, { list: "portal" })));
      const items: PortalDocument[] = [
        ...planRows
          .filter((p) => list.has(p.clientId))
          .map((p): PortalDocument => {
            // PORTAL-02: a signed assessment or progress report is shared to read, like a shared report file; only a plan someone follows is "in use".
            const report = p.status === "final" ? PLAN_REPORT_KIND[p.type] : null;
            return {
              kind: "plan",
              id: p.id,
              title: p.title,
              client: list.get(p.clientId)!,
              date: (p.status === "final" ? p.finalOn : p.sentOn) ?? "",
              state: report ? "report" : p.status === "final" ? "final" : owed.has(p.id) ? "to_sign" : "waiting",
              fileKind: report,
              sizeBytes: null,
              contentType: report ? "application/pdf" : null,
              version: p.version,
            };
          }),
        ...fileRows
          .filter((f) => list.has(f.clientId))
          .map(
            (f): PortalDocument => ({
              kind: "file",
              id: f.id,
              title: f.title,
              client: list.get(f.clientId)!,
              date: f.on ?? "",
              state: "file",
              fileKind: f.kind,
              sizeBytes: Number(f.sizeBytes),
              contentType: f.contentType,
              version: null,
            }),
          ),
      ];
      // Things to sign first, then newest first.
      items.sort((a, b) => Number(b.state === "to_sign") - Number(a.state === "to_sign") || b.date.localeCompare(a.date));
      return { items };
    });
    return c.json(body);
  });

  // CONTENT-02: the agency's live items for families, or for facility staff, in the person's language.
  const audiencesOf = (c: Context<PortalEnv>): ContentAudience[] => [...new Set(c.var.contacts.map((k): ContentAudience => (k.relationship === "facility" ? "facility" : "family")))];
  r.get("/content", async (c) => c.json(await asPortal(c, async (tx): Promise<ContentShelf> => ({ items: await shelfOf(tx, audiencesOf(c), langOf(c), myContactIds(c)) }))));
  r.get("/content/:id", async (c) => {
    const lang = c.req.query("lang") === "en" || c.req.query("lang") === "es" ? (c.req.query("lang") as "en" | "es") : langOf(c);
    const page = await asPortal(c, (tx) => pageOf(tx, c.req.param("id"), audiencesOf(c), lang, myContactIds(c)));
    return page ? c.json(page satisfies ContentPage) : fail(c, 404, "NOT_FOUND", "No item with that ID");
  });
  // CONTENT-04: the person confirms they read the live version. Each of their contacts the item is
  // addressed to gets the confirmation, so every client's record shows it. Written to the audit log.
  r.post("/content/:id/confirm", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", "No item with that ID");
    const out = await asPortal(c, async (tx) => {
      const [item] = await tx.execute<{ live_version: number; require_confirm: boolean; audience: ContentAudience[] }>(
        sql`select i.live_version, i.require_confirm, i.audience::text[] as audience from app.content_items i where i.id = ${id} and ${liveSql("i")}`,
      );
      const mine = item ? c.var.contacts.filter((k) => item.audience.includes(k.relationship === "facility" ? "facility" : "family")) : [];
      if (!item || !mine.length) return "missing" as const;
      if (!item.require_confirm) return "not_required" as const;
      for (const k of mine) {
        await tx.execute(sql`insert into app.content_contact_reads (item_id, contact_id, client_id, confirmed_version, confirmed_at)
          values (${id}, ${k.id}, ${k.clientId}, ${item.live_version}, now())
          on conflict (tenant_id, item_id, contact_id) do update set confirmed_version = excluded.confirmed_version, confirmed_at = excluded.confirmed_at`);
      }
      await tx.insert(auditEvents).values(mine.map((k) => auditRow(c, "sign", "content", id, k.clientId, { version: item.live_version })));
      const [d] = await tx.execute<{ on: string }>(sql`select ${dayOf(sql`now()`)} as on`);
      return { confirmedOn: d!.on } satisfies PortalContentConfirmed;
    });
    if (out === "missing") return fail(c, 404, "NOT_FOUND", "No item with that ID");
    if (out === "not_required") return fail(c, 409, "NOT_REQUIRED", "This item doesn't ask for a confirmation");
    return c.json(out);
  });

  // CONTENT-05: a picture or PDF of a live item addressed to this person. The policies hide the rest.
  r.get("/content/:id/media/:mediaId", async (c) => {
    const id = c.req.param("id");
    const row = await asPortal(c, async (tx) => ((await pageOf(tx, id, audiencesOf(c), "en")) ? mediaOf(tx, id, c.req.param("mediaId")) : null));
    return row ? sendMedia(c, opts.storage, row, "private") : fail(c, 404, "NOT_FOUND", "No picture or file with that ID");
  });

  // A shared file. Only files staff marked for the family; the policy hides the rest.
  r.get("/documents/:id/file", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NO_PLAN);
    const row = await asPortal(c, async (tx) => {
      const [d] = await tx.select().from(documents).where(eq(documents.id, id));
      if (!d) return null;
      await tx.insert(auditEvents).values(auditRow(c, "view", "document", d.id, d.clientId, { file: true }));
      return d;
    });
    if (!row) return fail(c, 404, "NOT_FOUND", NO_PLAN);
    const file = await opts.storage.get(row.blobKey);
    if (!file) return fail(c, 404, "NOT_FOUND", "The file is missing. Call the office");
    const download = c.req.query("download") === "1";
    return new Response(file.bytes as Uint8Array<ArrayBuffer>, {
      headers: {
        "Content-Type": row.contentType,
        "Content-Length": String(file.bytes.byteLength),
        "Content-Disposition": `${download ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(row.fileName)}`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  });

  /** A plan version as the family reads it, or null when they may not see it. */
  async function planOf(c: Context<PortalEnv>, tx: Tx, id: string): Promise<PortalPlan | null> {
    const [p] = await tx
      .select({ p: plans, bcba: staff.name, sentOn: day(plans.sentAt), finalOn: day(plans.finalAt) })
      .from(plans)
      .innerJoin(clients, eq(clients.id, plans.clientId))
      .leftJoin(staff, eq(staff.id, clients.bcbaId))
      .where(eq(plans.id, id));
    const list = await myClients(c, tx);
    if (!p || !list.has(p.p.clientId) || (p.p.status !== "signing" && p.p.status !== "final")) return null;
    const signers = await tx.select().from(planSigners).where(eq(planSigners.planId, id)).orderBy(asc(planSigners.position));
    const mine = new Set(c.var.contacts.map((k) => k.id));
    // The version this replaces, while it is still final (until this one is).
    const [previous] = p.p.supersedesId
      ? await tx
          .select({ version: plans.version, content: plans.content })
          .from(plans)
          .where(and(eq(plans.id, p.p.supersedesId), eq(plans.status, "final")))
      : [];
    const lang = langOf(c);
    const sections = (p.p.sections as PlanSectionTemplate[]).map(sectionIn(lang));
    const content = p.p.content as PlanContent;
    const before = (previous?.content ?? {}) as PlanContent;
    const changed = previous
      ? sections
          .filter((s) => JSON.stringify(content[s.key] ?? null) !== JSON.stringify(before[s.key] ?? null))
          .map((s): PortalPlanChange => {
            const now = itemsOf(s, content[s.key]);
            const then = itemsOf(s, before[s.key]);
            return { key: s.key, title: s.title, added: now.filter((x) => !then.includes(x)), removed: then.filter((x) => !now.includes(x)) };
          })
      : null;
    const owed = p.p.status === "signing" ? signers.find((s) => s.contactId && mine.has(s.contactId) && !s.signedOn) : undefined;
    const [asked] = owed
      ? await tx
          .select({ note: planChangeRequests.note, askedOn: dayOf(planChangeRequests.askedAt) })
          .from(planChangeRequests)
          .where(and(eq(planChangeRequests.signerId, owed.id), isNull(planChangeRequests.answeredAt)))
      : [];
    return {
      id: p.p.id,
      title: (lang === "es" && p.p.titleEs) || p.p.title,
      version: p.p.version,
      type: p.p.type,
      status: p.p.status,
      client: list.get(p.p.clientId)!,
      bcba: p.bcba,
      sentOn: p.sentOn,
      finalOn: p.finalOn,
      // Only while it waits: once final, the day asked for no longer matters.
      signBy: p.p.status === "signing" ? p.p.signBy : null,
      sections,
      content,
      changes: previous && changed ? { version: previous.version, sections: changed } : null,
      signers: signers.map((s) => ({ name: s.name, role: s.role, signedOn: s.signedOn, you: Boolean(s.contactId && mine.has(s.contactId)) })),
      mySigner: owed ? { id: owed.id, name: owed.name } : null,
      myChange: asked ? { note: asked.note, askedOn: asked.askedOn! } : null,
    };
  }

  r.get("/plans/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NO_PLAN);
    const body = await asPortal(c, async (tx) => {
      const plan = await planOf(c, tx, id);
      if (plan) await tx.insert(auditEvents).values(auditRow(c, "view", "plan", id, plan.client.id));
      return plan;
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NO_PLAN);
  });

  // PORTAL-02: a plan the family can see, as a PDF in their language (or the one asked for). Audited as an export.
  r.get("/plans/:id/pdf", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NO_PLAN);
    const asked = c.req.query("lang");
    const lang = asked === "en" || asked === "es" ? asked : langOf(c);
    const agency = (await getPublicBranding(db, opts.hostOf(c)))?.displayName ?? "";
    const made = await asPortal(c, async (tx) => {
      // planOf says whether they may see it. The PDF is built from the plan's own rows: the
      // portal cannot read regional centers, so the family's copy leaves that line out.
      const plan = await planOf(c, tx, id);
      if (!plan) return null;
      const [r] = await tx
        .select({ p: plans, first: clients.firstName, last: clients.lastName, createdOn: day(plans.createdAt), today: viewerToday })
        .from(plans)
        .innerJoin(clients, eq(clients.id, plans.clientId))
        .where(eq(plans.id, id));
      const signers = await tx.select().from(planSigners).where(eq(planSigners.planId, id)).orderBy(asc(planSigners.position));
      await tx.insert(auditEvents).values(auditRow(c, "export", "plan", id, plan.client.id, { format: "pdf", version: r!.p.version }));
      const bytes = await planPdfFrom(
        {
          type: r!.p.type,
          title: r!.p.title,
          titleEs: r!.p.titleEs,
          version: r!.p.version,
          status: r!.p.status,
          client: `${r!.first} ${r!.last}`,
          regionalCenter: null,
          createdOn: r!.createdOn!,
          sentOn: plan.sentOn,
          finalOn: plan.finalOn,
          reviewDue: r!.p.reviewDue,
          sections: r!.p.sections as PlanSectionTemplate[],
          content: r!.p.content as PlanContent,
          signers,
        },
        { agency, art: await opts.art(c, tx), today: r!.today },
        lang,
      );
      return { version: r!.p.version, today: r!.today, bytes };
    });
    if (!made) return fail(c, 404, "NOT_FOUND", NO_PLAN);
    return c.body(made.bytes as Uint8Array<ArrayBuffer>, 200, {
      "content-type": "application/pdf",
      "content-disposition": `${c.req.query("download") === "1" ? "attachment" : "inline"}; filename="plan-v${made.version}-${made.today}.pdf"`,
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    });
  });

  // PORTAL-03: a signer asks for a change instead of signing. One open request each; staff answer it.
  r.post("/plans/:id/change", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NO_PLAN);
    const input = parsePortalChange(await c.req.json().catch(() => null));
    const body = await asPortal(c, async (tx) => {
      const plan = await planOf(c, tx, id);
      if (!plan) return null;
      if (!plan.mySigner) throw new Invalid("This plan is not waiting for your signature");
      if (plan.myChange) throw new Invalid("You already asked for a change. The team will call you or send a new version");
      const [s] = await tx.select({ contactId: planSigners.contactId }).from(planSigners).where(eq(planSigners.id, plan.mySigner.id));
      await tx.insert(planChangeRequests).values({ planId: id, signerId: plan.mySigner.id, contactId: s!.contactId!, clientId: plan.client.id, note: input.note });
      // The note can hold anything the family typed: the audit row says only that they asked.
      await tx.insert(auditEvents).values(auditRow(c, "update", "plan", id, plan.client.id, { changeRequest: "asked" }));
      return planOf(c, tx, id);
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NO_PLAN);
  });

  // PORTAL-03: the person signs with their typed name and a drawn signature, or with the typed name alone.
  // The last signature makes the plan final.
  r.post("/plans/:id/sign", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NO_PLAN);
    const input = parsePortalSign(await c.req.json().catch(() => null));
    const body = await asPortal(c, async (tx) => {
      const [p] = await tx.select().from(plans).where(eq(plans.id, id));
      if (!p) return null;
      const [s] = await tx.select().from(planSigners).where(and(eq(planSigners.id, input.signerId), eq(planSigners.planId, id)));
      if (!s || !s.contactId || !c.var.contacts.some((k) => k.id === s.contactId)) return null;
      if (p.status !== "signing") throw new Invalid("This plan is no longer waiting for signatures");
      if (s.signedOn) throw new Invalid("You have already signed this plan");
      await tx
        .update(planSigners)
        .set({ signedOn: sql`current_date`, method: "portal", signedName: input.name, signature: input.signature, signedAt: sql`now()`, recordedAt: sql`now()` })
        .where(eq(planSigners.id, s.id));
      await tx.insert(auditEvents).values(auditRow(c, "sign", "plan", id, p.clientId, { signer: s.role, method: "portal", typed: input.signature === null }));
      await finalizeIfSigned(tx, p, (detail) => auditRow(c, "update", "plan", id, p.clientId, detail));
      return planOf(c, tx, id);
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NO_PLAN);
  });

  // PORTAL-04: the courses assigned to this person, with their progress, and a house manager's staff's.
  r.get("/training", async (c) => {
    const body = await asPortal(c, async (tx): Promise<PortalTraining> => {
      const [t] = await tx.execute<{ d: string }>(sql`select ${viewerToday} as d`);
      const items = await learnerCourses(tx, await learner(c, tx));
      const about = [...new Set(items.flatMap((x) => (x.client ? [x.client.id] : [])))];
      if (about.length) await tx.insert(auditEvents).values(about.map((id) => auditRow(c, "view", "enrollment", null, id, { list: "portal" })));
      return { items, today: t!.d, staff: null };
    });
    body.staff = await houseTrainingOf(c);
    return c.json(body);
  });

  // A lesson's video or PDF. Video players ask for parts of the file (Range), which Safari needs to play at all.
  r.get("/lessons/:id/file", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NO_LESSON);
    const range = c.req.header("range") ?? "";
    const found = await asPortal(c, async (tx) => {
      const l = await openLesson(tx, await learner(c, tx), id);
      // One audit row per viewing, not one per part of the video.
      if (l && firstPart(range)) await tx.insert(auditEvents).values(auditRow(c, "view", "course", l.row.courseId, l.course.client?.id ?? null, { lesson: l.row.position }));
      return l;
    });
    if (!found) return fail(c, 404, "NOT_FOUND", NO_LESSON);
    return (await lessonFileResponse(opts.storage, found.row, range)) ?? fail(c, 404, "NOT_FOUND", "The lesson file is missing. Call the office");
  });

  r.get("/lessons/:id/captions/:lang", async (c) => {
    const { id, lang } = c.req.param();
    if (!UUID.test(id) || (lang !== "en" && lang !== "es")) return fail(c, 404, "NOT_FOUND", NO_LESSON);
    const found = await asPortal(c, async (tx) => openLesson(tx, await learner(c, tx), id));
    return (found && (await captionsResponse(opts.storage, found.row, lang))) ?? fail(c, 404, "NOT_FOUND", NO_LESSON);
  });

  // LMS-05: a picture of a written page.
  r.get("/lessons/:id/media/:mediaId", async (c) => {
    const { id, mediaId } = c.req.param();
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NO_LESSON);
    const found = await asPortal(c, async (tx) => openLesson(tx, await learner(c, tx), id));
    return (found && (await pictureResponse(opts.storage, found.row, mediaId))) ?? fail(c, 404, "NOT_FOUND", NO_LESSON);
  });

  // LMS-03: the certificate for a course this person finished, in the page's language.
  r.get("/training/:enrollmentId/certificate", async (c) => {
    const id = c.req.param("enrollmentId");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NO_CERTIFICATE);
    const asked = c.req.query("lang");
    const agency = (await getPublicBranding(db, opts.hostOf(c)))?.displayName ?? "";
    const made = await asPortal(c, async (tx) => {
      const m = await certificateOf(tx, id, { agency, art: await opts.art(c, tx), who: { contactIds: myContactIds(c), clients: new Map() }, ...(asked === "en" || asked === "es" ? { lang: asked } : {}) });
      if (m) await tx.insert(auditEvents).values(auditRow(c, "export", "enrollment", id, m.clientId, { course: m.courseId, certificate: true }));
      return m;
    });
    return made ? certificateResponse(made) : fail(c, 404, "NOT_FOUND", NO_CERTIFICATE);
  });

  // PORTAL-04: the person finished a lesson. Every answer must be right.
  r.post("/training/:enrollmentId/lessons/:lessonId/done", async (c) => {
    const { enrollmentId, lessonId } = c.req.param();
    if (!UUID.test(enrollmentId) || !UUID.test(lessonId)) return fail(c, 404, "NOT_FOUND", NO_LESSON);
    const answers = parseAnswers(await c.req.json().catch(() => null));
    const body = await asPortal(c, async (tx): Promise<PortalLessonResult | null> =>
      lessonDone(tx, await learner(c, tx), enrollmentId, lessonId, answers, (detail, clientId) =>
        auditRow(c, "update", "enrollment", enrollmentId, clientId, detail),
      ),
    );
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NO_LESSON);
  });

  return r;
}

