// The consultant's own clients: the list (VISIT-15), and one person's page in
// five tabs (VISIT-23). Minimum necessary: the person, where they are and who
// to call, the plans in use, units left, the team's visits and what the notes
// say. Contacts without a signed release are left out, unless they speak for
// the client. The age but no birth date, and no authorization numbers.
// Row-level security still narrows a consultant to their own clients; this
// narrows further, to the clients this person is on the team of or has a visit
// with from 30 days ago on, whatever role they have. Every read is audited.
import { Hono, type Context } from "hono";
import { and, asc, desc, eq, inArray, isNotNull, isNull, ne, or, sql, type SQL } from "drizzle-orm";
import { auditEvents, authorizations, clientPlaces, clients, clientTeam, facilities, plans, regionalCenters, staff, vendorServices, visits, withTenant, type Db, type Tx } from "@tendline/db";
import {
  PLAN_TYPES,
  roleCan,
  type MyClient,
  type MyClientList,
  type MyClientPastVisit,
  type MyClientPlan,
  type MyClientPlans,
  type MyClientProfile,
  type MyClientRow,
  type MyClientVisits,
  type PlanSectionTemplate,
  type PlanStep,
  type RoleCapability,
} from "@tendline/contracts";
import { audit } from "./audit.ts";
import { contactsOf, shareableContacts } from "./client-people.ts";
import { diagnosesOf } from "./diagnoses.ts";
import { fieldGoalsOf } from "./goals.ts";
import { type Env, fail, UUID, zoneOf } from "./http.ts";
import { sentBackWords } from "./my-day.ts";
import { myPlaces } from "./places.ts";
import { readsWholeNote } from "./individual-notes.ts";
import { lastNoteAbout, SUBMITTED_NOTE, submittedCount, submittedNotes } from "./team-notes.ts";
import { dayOf, dayStart, split, viewerToday, viewerTodayStart } from "./time.ts";
import { rowsQuery, summaryOut } from "./visits.ts";

const NOT_FOUND = "No individual of yours with that ID";
const NOT_YOUR_ROLE = "Your role does not read this part of the record";
/** How many visits each list on the Visits tab shows. */
const VISITS_SHOWN = 5;

/** Not cancelled, and not done: not checked in, or checked in and not out. */
const OPEN = sql`(${visits.status} = 'scheduled' or (${visits.status} = 'in_progress' and ${visits.checkOutAt} is null))`;
/** Still to come or under way. A visit today that is not done stays here after its booked end: a late visit is still the next one. */
const COMING = sql`(${OPEN} and (${visits.scheduledEnd} >= now() or ${visits.scheduledStart} >= ${viewerTodayStart}))`;

/** The ids of the clients this person works with: on the team now, or a visit from 30 days ago on. */
export async function myClientIds(tx: Tx, me: string): Promise<{ ids: string[]; today: string }> {
  const [today] = await tx.execute<{ d: string }>(sql`select ${viewerToday} as d`);
  const team = await tx
    .select({ id: clientTeam.clientId })
    .from(clientTeam)
    .where(and(eq(clientTeam.staffId, me), or(isNull(clientTeam.endedOn), sql`${clientTeam.endedOn} >= ${today!.d}::date`)));
  const seen = await tx
    .selectDistinct({ id: visits.clientId })
    .from(visits)
    .where(and(eq(visits.staffId, me), ne(visits.status, "cancelled"), sql`${visits.scheduledStart} >= ${dayStart(today!.d, -30)}`));
  return { ids: [...new Set([...team, ...seen].map((r) => r.id))], today: today!.d };
}

/** Each client's final plan that prints crisis steps on the card, the most important plan type first. */
export async function crisisPlans(tx: Tx, clientIds: string[]) {
  if (!clientIds.length) return new Map<string, Final>();
  const finals = await tx
    .select({ id: plans.id, clientId: plans.clientId, type: plans.type, version: plans.version, sections: plans.sections, content: plans.content })
    .from(plans)
    .where(and(inArray(plans.clientId, clientIds), eq(plans.status, "final")));
  const best = new Map<string, Final>();
  for (const p of finals
    .filter((x) => (x.sections as PlanSectionTemplate[]).some((s) => s.onCard))
    .sort((a, b) => PLAN_TYPES.indexOf(a.type) - PLAN_TYPES.indexOf(b.type))) {
    if (!best.has(p.clientId)) best.set(p.clientId, p);
  }
  return best;
}
type Final = { id: string; version: number; sections: unknown; content: unknown };

/** The first steps section of a plan, without empty steps. */
function stepsOf(p: Pick<Final, "sections" | "content">): PlanStep[] {
  const section = (p.sections as PlanSectionTemplate[]).find((s) => s.kind === "steps");
  return section ? (((p.content as Record<string, unknown>)[section.key] ?? []) as PlanStep[]).filter((x) => x.title.trim()) : [];
}

const pointOf = (lat: number | null, lng: number | null) => (lat !== null && lng !== null ? { lat, lng } : null);

export function myClientRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);

  r.get("/me/clients", async (c) => {
    const me = c.var.userId;
    if (!me) return fail(c, 401, "AUTH_REQUIRED", "Sign in to see your individuals");
    const body = await inTenant(c, async (tx): Promise<MyClientList> => {
      const { ids, today } = await myClientIds(tx, me);
      if (!ids.length) return { items: [], today };
      const rows = await tx
        .select({ id: clients.id, firstName: clients.firstName, lastName: clients.lastName, city: clients.city, facility: facilities.name, bcba: staff.name })
        .from(clients)
        .leftJoin(facilities, eq(facilities.id, clients.facilityId))
        .leftJoin(staff, eq(staff.id, clients.bcbaId))
        .where(and(inArray(clients.id, ids), ne(clients.status, "discharged")))
        .orderBy(asc(clients.firstName), asc(clients.lastName));
      const auths = await tx
        .select({ clientId: authorizations.clientId, name: vendorServices.name, unit: vendorServices.unit, authorized: authorizations.unitsAuthorized, used: authorizations.unitsUsed })
        .from(authorizations)
        .innerJoin(vendorServices, eq(vendorServices.id, authorizations.vendorServiceId))
        .where(and(inArray(authorizations.clientId, ids), ne(authorizations.status, "ended")))
        .orderBy(asc(authorizations.endDate));
      const withPlan = await crisisPlans(tx, ids);
      const next = await tx
        .select({ clientId: visits.clientId, at: sql<string>`to_char(min(${visits.scheduledStart}) at time zone app.viewer_zone(), 'YYYY-MM-DD"T"HH24:MI')` })
        .from(visits)
        .where(and(eq(visits.staffId, me), inArray(visits.clientId, ids), eq(visits.status, "scheduled"), sql`${visits.scheduledEnd} >= now()`))
        .groupBy(visits.clientId);
      await tx.insert(auditEvents).values(audit(c, "view", "client", null, null, { list: "my_clients", count: rows.length }));
      const items: MyClientRow[] = rows.map((x) => {
        const open = auths.find((a) => a.clientId === x.id);
        return {
          ...x,
          plan: withPlan.has(x.id),
          nextVisit: split(next.find((n) => n.clientId === x.id)?.at ?? null),
          service: open ? { name: open.name, unit: open.unit, left: Math.max(0, open.authorized - open.used), authorized: open.authorized } : null,
        };
      });
      return { items, today };
    });
    return c.json(body);
  });

  /**
   * One part of a person's page: 401 with nobody signed in, 403 for a role that does not read it,
   * 404 when the person is not the reader's. `load` audits what it read.
   */
  const part = <T extends object>(path: string, cap: RoleCapability | null, load: (x: { c: Context<Env>; tx: Tx; me: string; id: string; today: string }) => Promise<T>) =>
    r.get(path, async (c) => {
      const me = c.var.userId;
      if (!me) return fail(c, 401, "AUTH_REQUIRED", "Sign in to see your individuals");
      const id = c.req.param("id") ?? "";
      if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
      if (cap && !roleCan(c.var.roles, cap, "read")) return fail(c, 403, "FORBIDDEN", NOT_YOUR_ROLE);
      const body = await inTenant(c, async (tx): Promise<T | null> => {
        const { ids, today } = await myClientIds(tx, me);
        if (!ids.includes(id)) return null;
        return load({ c, tx, me, id, today });
      });
      return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
    });

  part("/me/clients/:id", null, async ({ c, tx, me, id, today }): Promise<MyClient> => {
    const [row] = await tx.select({ k: clients, at: facilities }).from(clients).leftJoin(facilities, eq(facilities.id, clients.facilityId)).where(eq(clients.id, id));
    const { k, at } = row!;
    const people = await contactsOf(tx, id);
    const contacts = people ? shareableContacts(people, c.var.roles).items : [];
    const [bcba] = k.bcbaId ? await tx.select({ name: staff.name, phone: staff.phone }).from(staff).where(eq(staff.id, k.bcbaId)) : [];
    const auths = await tx
      .select({ name: vendorServices.name, unit: vendorServices.unit, authorized: authorizations.unitsAuthorized, used: authorizations.unitsUsed, endDate: authorizations.endDate })
      .from(authorizations)
      .innerJoin(vendorServices, eq(vendorServices.id, authorizations.vendorServiceId))
      .where(and(eq(authorizations.clientId, id), ne(authorizations.status, "ended")))
      .orderBy(asc(authorizations.endDate));
    const [next] = await rowsQuery(tx, and(eq(visits.clientId, id), eq(visits.staffId, me), COMING)).limit(1);
    const [site] = next?.v.facilityId ? await tx.select({ name: facilities.name }).from(facilities).where(eq(facilities.id, next.v.facilityId)) : [];
    const [seen] = next ? await tx.select({ id: visits.id }).from(visits).where(and(eq(visits.clientId, id), isNotNull(visits.checkInAt))).limit(1) : [];
    const back = (await rowsQuery(tx, and(eq(visits.clientId, id), eq(visits.staffId, me), eq(visits.status, "sent_back")))).at(-1);
    const said = back && (await sentBackWords(tx, [back]))[0];
    const lastNote = readsWholeNote(c.var.roles) ? await lastNoteAbout(tx, id) : null;
    await tx.insert(auditEvents).values(audit(c, "view", "client", id, id, { screen: "field_client", ...(lastNote ? { lastNote: lastNote.noteId } : {}) }));
    return {
      today,
      client: { id: k.id, firstName: k.firstName, lastName: k.lastName },
      service: auths[0]?.name ?? null,
      home: { addressLine: k.addressLine, city: k.city, zip: k.zip, point: pointOf(k.addressLat, k.addressLng) },
      facility: at && { id: at.id, name: at.name, type: at.type, phone: at.phone, addressLine: at.addressLine, city: at.city, zip: at.zip, point: pointOf(at.addressLat, at.addressLng) },
      contacts: contacts.map(({ id: cid, name, relationship, detail, phone, language, contactBy, releaseExpiresOn }) => ({ id: cid, name, relationship, detail, phone, language, contactBy, releaseExpiresOn })),
      bcba: bcba ? { name: bcba.name, phone: bcba.phone } : null,
      coordinator: k.coordinatorName ? { name: k.coordinatorName, phone: k.coordinatorPhone } : null,
      crisisPlanId: roleCan(c.var.roles, "plans", "read") ? ((await crisisPlans(tx, [id])).get(id)?.id ?? null) : null,
      next: next ? { visit: summaryOut(next), facility: site?.name ?? null, first: !seen } : null,
      sentBack: back ? { visitId: back.v.id, start: split(back.start)!, by: said?.by ?? null, words: said?.words ?? null } : null,
      lastNote,
      units: auths.map((a) => ({ service: a.name, unit: a.unit, left: Math.max(0, a.authorized - a.used), authorized: a.authorized, endDate: a.endDate })),
    };
  });

  part("/me/clients/:id/goals", "goals", async ({ c, tx, id }) => {
    const body = await fieldGoalsOf(tx, id);
    await tx.insert(auditEvents).values(audit(c, "view", "goal", null, id, { screen: "field_client", count: body.items.length }));
    return body;
  });

  part("/me/clients/:id/plans", "plans", async ({ c, tx, id }): Promise<MyClientPlans> => {
    const rows = await tx
      .select({ id: plans.id, type: plans.type, title: plans.title, version: plans.version, status: plans.status, finalOn: dayOf(plans.finalAt), sections: plans.sections, content: plans.content, by: staff.name })
      .from(plans)
      .leftJoin(staff, eq(staff.id, plans.createdBy))
      .where(and(eq(plans.clientId, id), ne(plans.status, "superseded")))
      .orderBy(desc(plans.version));
    rows.sort((a, b) => PLAN_TYPES.indexOf(a.type) - PLAN_TYPES.indexOf(b.type));
    const final = rows.filter((p) => p.status === "final");
    await tx.insert(auditEvents).values(audit(c, "view", "plan", null, id, { screen: "field_client", count: rows.length }));
    return {
      items: final.map((p): MyClientPlan => ({ id: p.id, type: p.type, title: p.title, version: p.version, finalOn: p.finalOn, steps: stepsOf(p) })),
      coming: rows.flatMap((p) =>
        p.status === "draft" || p.status === "signing" ? [{ id: p.id, title: p.title, version: p.version, stage: p.status, by: p.by, inUse: final.find((x) => x.type === p.type)?.version ?? null }] : [],
      ),
    };
  });

  part("/me/clients/:id/visits", null, async ({ c, tx, me, id, today }): Promise<MyClientVisits> => {
    const about = (...more: (SQL | undefined)[]) => and(eq(visits.clientId, id), ...more);
    const mineOnly = c.req.query("who") === "mine";
    const coming = await rowsQuery(tx, about(COMING)).limit(VISITS_SHOWN);
    const reads = readsWholeNote(c.var.roles);
    const past = reads
      ? await tx
          .select({ id: visits.id })
          .from(visits)
          .where(about(ne(visits.status, "cancelled"), sql`not ${COMING}`, sql`${visits.scheduledStart} < now()`, mineOnly ? eq(visits.staffId, me) : or(eq(visits.staffId, me), SUBMITTED_NOTE)))
          .orderBy(desc(visits.scheduledStart), desc(visits.id))
          .limit(VISITS_SHOWN)
      : [];
    const rows = past.length ? (await rowsQuery(tx, inArray(visits.id, past.map((p) => p.id)))).reverse() : [];
    const notes = await submittedNotes(tx, rows.map((x) => x.v.id));
    const returned = await sentBackWords(tx, rows.filter((x) => x.v.staffId === me));
    const team = await tx
      .select({ id: staff.id, name: staff.name, role: clientTeam.role, phone: staff.phone })
      .from(clientTeam)
      .innerJoin(staff, eq(staff.id, clientTeam.staffId))
      .where(and(eq(clientTeam.clientId, id), or(isNull(clientTeam.endedOn), sql`${clientTeam.endedOn} >= ${today}::date`)))
      .orderBy(asc(staff.name));
    const [bcba] = await tx.select({ id: staff.id, name: staff.name, phone: staff.phone }).from(clients).innerJoin(staff, eq(staff.id, clients.bcbaId)).where(eq(clients.id, id));
    const everyone = [...(bcba ? [{ ...bcba, role: "bcba" as const }] : []), ...team];
    await tx.insert(auditEvents).values(audit(c, "view", "visit", null, id, { screen: "field_client", count: coming.length + rows.length }));
    return {
      today,
      coming: coming.map((x) => ({ id: x.v.id, start: split(x.start)!, end: split(x.end)!, service: x.serviceName, staff: x.staffName, mine: x.v.staffId === me, underWay: x.v.status === "in_progress", late: x.late })),
      past: rows.map((x): MyClientPastVisit => {
        const back = returned.find((b) => b.visitId === x.v.id);
        return {
          id: x.v.id,
          start: split(x.start)!,
          status: x.v.status,
          minutes: summaryOut(x).minutes,
          staff: x.staffName,
          mine: x.v.staffId === me,
          service: { name: x.serviceName, unit: x.unit },
          units: x.v.units,
          servicesPerformed: x.v.servicesPerformed,
          noteId: notes.get(x.v.id)?.noteId ?? null,
          words: notes.get(x.v.id)?.words ?? null,
          sentBack: back ? { by: back.by, words: back.words } : null,
        };
      }),
      notes: reads ? await submittedCount(tx, id, mineOnly ? me : undefined) : 0,
      // The BCBA can be on the team list too; each person shows once.
      team: everyone.filter((p, i) => p.id !== me && everyone.findIndex((q) => q.id === p.id) === i),
    };
  });

  // CLIENT-09 (D-89): who the person is. The age, never the birth date.
  part("/me/clients/:id/profile", null, async ({ c, tx, me, id }): Promise<MyClientProfile> => {
    const [k] = await tx
      .select({
        firstName: clients.firstName,
        lastName: clients.lastName,
        preferredName: clients.preferredName,
        age: sql<number>`extract(year from age(app.viewer_today(), ${clients.dob}))::int`,
        language: clients.language,
        uci: clients.uci,
        services: clients.services,
        facilityId: clients.facilityId,
        center: { id: regionalCenters.id, name: regionalCenters.name },
      })
      .from(clients)
      .innerJoin(regionalCenters, eq(regionalCenters.id, clients.regionalCenterId))
      .where(eq(clients.id, id));
    const { center, facilityId, ...who } = k!;
    const open = await myPlaces(tx, me);
    const places = await tx.selectDistinct({ name: clientPlaces.name }).from(clientPlaces).where(eq(clientPlaces.clientId, id)).orderBy(asc(clientPlaces.name));
    const diagnoses = roleCan(c.var.roles, "diagnoses", "read") ? ((await diagnosesOf(tx, id))?.items ?? []) : null;
    await tx.insert(auditEvents).values(audit(c, "view", "client", id, id, { screen: "field_profile", ...(diagnoses ? { diagnoses: diagnoses.length } : {}) }));
    return {
      ...who,
      diagnoses,
      places: places.map((p) => p.name),
      center: { ...center, open: open.centers.some((x) => x.id === center.id) },
      facilityOpen: open.partners.some((x) => x.id === facilityId),
    };
  });

  return r;
}
