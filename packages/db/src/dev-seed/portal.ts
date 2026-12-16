// Local development only: what the portal's two made-up logins see
// (PORTAL-01 to PORTAL-03). The family contact (the browser tests' family
// login) gets a final plan to read and one waiting for their signature. A
// facility's house manager becomes a contact for each resident there, with a
// plan waiting for the facility's signature where the agency's plans ask for
// one. dev-logins then lets both into the portal. She is the house manager
// (PORTAL-04) of a home people live in, never a day program: her home has four
// staff, their courses and a shift roster.
import { and, asc, eq, inArray, isNotNull, isNull, notInArray, or, sql } from "drizzle-orm";
import type { FacilityType, PlanType } from "@tendline/contracts";
import type { Tx } from "../client.ts";
import { clientContacts, clients, courseEnrollments, courseLessons, courses, facilities, facilityShifts, lessonCompletions, planSigners, planTemplates, plans, staff } from "../schema.ts";
import { portalFacilityContact, portalHouseStaff, PORTAL_FAMILY_EMAIL } from "./names.ts";
import { random, type Random } from "./random.ts";
import { version, type Who } from "./plans.ts";

/** A facility with fewer residents than this gets more, so its contact has several to look after. */
const RESIDENTS = 3;
/** The kinds of facility people live in: a house manager's home is one of these. */
const HOMES: FacilityType[] = ["group_home", "supported_living"];
/** Which kind of plan a family reads first. */
const ORDER: PlanType[] = ["crisis", "fbs", "deescalation", "assessment", "progress_report"];

async function who(tx: Tx, clientId: string): Promise<Who> {
  const [c] = await tx
    .select({ id: clients.id, firstName: clients.firstName, lastName: clients.lastName, bcbaId: clients.bcbaId, bcbaName: staff.name })
    .from(clients)
    .leftJoin(staff, eq(staff.id, clients.bcbaId))
    .where(eq(clients.id, clientId));
  return c!;
}

/** The agency's templates a client has no plan of yet, the ones that need this signer first. */
async function freeTemplates(tx: Tx, clientId: string, signer: "guardian" | "facility") {
  const used = new Set((await tx.select({ type: plans.type }).from(plans).where(eq(plans.clientId, clientId))).map((p) => p.type));
  const list = (await tx.select().from(planTemplates)).filter((t) => !used.has(t.type));
  return list.sort((a, b) => Number(b.signerRoles.includes(signer)) - Number(a.signerRoles.includes(signer)) || ORDER.indexOf(a.type) - ORDER.indexOf(b.type));
}

/** Returns how many plan versions and contacts were made. */
export async function seedPortal(tx: Tx, slug: string): Promise<number> {
  const r = random(`${slug}:portal`);
  let made = await familyPlans(tx, r, PORTAL_FAMILY_EMAIL);
  made += await facilityContact(tx, r);
  made += await seedHouse(tx);
  return made;
}

/** A family contact, by email: per client of theirs, a final plan and one sent to them to sign. Made once; returns how many plans. */
export async function familyPlans(tx: Tx, r: Random, email: string): Promise<number> {
  let made = 0;
  const family = await tx
    .select({ id: clientContacts.id, name: clientContacts.name, clientId: clientContacts.clientId })
    .from(clientContacts)
    .innerJoin(clients, eq(clients.id, clientContacts.clientId))
    .where(and(eq(clientContacts.email, email), isNull(clientContacts.archivedAt), eq(clients.status, "active")));
  for (const k of family) {
    const [signs] = await tx.select({ id: planSigners.id }).from(planSigners).where(eq(planSigners.contactId, k.id)).limit(1);
    if (signs) continue;
    const c = await who(tx, k.clientId);
    const [first, second] = (await freeTemplates(tx, k.clientId, "guardian")).filter((t) => t.signerRoles.includes("guardian"));
    if (!first) continue;
    const guardian = { name: k.name, contactId: k.id };
    const final = await version(tx, r, c, first, { n: 1, status: "final", createdDays: 130, finalDays: 110, guardian });
    made++;
    // Sent to them: a second kind of plan, or the next version of the first. The BCBA has signed.
    if (second) await version(tx, r, c, second, { n: 1, status: "signing", createdDays: 6, signed: 1, guardian });
    else await version(tx, r, c, first, { n: 2, status: "signing", createdDays: 6, signed: 1, supersedes: final, guardian });
    made++;
  }
  return made;
}

/**
 * An earlier seed made her the contact for the place with the most clients, a day program on dev. Her rows
 * there, and her staff's, are archived; their courses end and their shifts there go, so facilityContact and
 * seedHouse set her up again at a home. Returns how many rows changed; 0 once she is at a home.
 */
export async function leaveDayProgram(tx: Tx): Promise<number> {
  const old = await tx
    .select({ clientId: clientContacts.clientId })
    .from(clientContacts)
    .innerJoin(clients, eq(clients.id, clientContacts.clientId))
    .leftJoin(facilities, eq(facilities.id, clients.facilityId))
    .where(
      and(
        eq(clientContacts.email, portalFacilityContact.email),
        eq(clientContacts.relationship, "facility"),
        isNull(clientContacts.archivedAt),
        or(isNull(facilities.type), notInArray(facilities.type, HOMES)),
      ),
    );
  if (!old.length) return 0;
  const rows = await tx
    .update(clientContacts)
    .set({ archivedAt: sql`now()` })
    .where(
      and(
        inArray(clientContacts.clientId, old.map((k) => k.clientId)),
        inArray(clientContacts.email, [portalFacilityContact.email, ...portalHouseStaff.map((p) => p.email)]),
        isNull(clientContacts.archivedAt),
      ),
    )
    .returning({ id: clientContacts.id });
  const ids = rows.map((k) => k.id);
  await tx.update(courseEnrollments).set({ endedAt: sql`now()` }).where(and(inArray(courseEnrollments.contactId, ids), isNull(courseEnrollments.endedAt)));
  await tx.delete(facilityShifts).where(inArray(facilityShifts.contactId, ids));
  return ids.length;
}

type FacilityPerson = { name: string; email: string; detail: string };

/**
 * A facility contact: one contact row per resident of a home, at a home with no house manager yet.
 * Made once; returns how many rows and plans. The browser tests' house manager is the default.
 */
export async function facilityContact(tx: Tx, r: Random, person: FacilityPerson = portalFacilityContact): Promise<number> {
  let made = person.email === portalFacilityContact.email ? await leaveDayProgram(tx) : 0;
  const [known] = await tx
    .select({ id: clientContacts.id })
    .from(clientContacts)
    .where(and(eq(clientContacts.email, person.email), isNull(clientContacts.archivedAt)))
    .limit(1);
  if (known) return made;
  const managed = (
    await tx
      .selectDistinct({ id: clients.facilityId })
      .from(clientContacts)
      .innerJoin(clients, eq(clients.id, clientContacts.clientId))
      .where(and(eq(clientContacts.houseManager, true), isNull(clientContacts.archivedAt), isNotNull(clients.facilityId)))
  ).map((m) => m.id!);
  const places = await tx
    .select({ id: facilities.id, phone: facilities.phone, residents: sql<number>`count(${clients.id})::int` })
    .from(facilities)
    .leftJoin(clients, and(eq(clients.facilityId, facilities.id), eq(clients.status, "active")))
    .where(and(eq(facilities.active, true), inArray(facilities.type, HOMES), managed.length ? notInArray(facilities.id, managed) : undefined))
    .groupBy(facilities.id)
    .orderBy(sql`count(${clients.id}) desc`, asc(facilities.name));
  const place = places[0];
  if (!place) return made;
  if (place.residents < RESIDENTS) {
    const more = await tx
      .select({ id: clients.id })
      .from(clients)
      .where(and(eq(clients.status, "active"), isNull(clients.facilityId)))
      .orderBy(asc(clients.lastName))
      .limit(RESIDENTS - place.residents);
    if (more.length) await tx.update(clients).set({ facilityId: place.id }).where(inArray(clients.id, more.map((m) => m.id)));
  }
  const residents = await tx
    .select({ id: clients.id })
    .from(clients)
    .where(and(eq(clients.facilityId, place.id), eq(clients.status, "active")))
    .orderBy(asc(clients.lastName), asc(clients.firstName));
  // An agency with no active clients (one set up through the console) gets no facility contact.
  if (!residents.length) return made;
  const rows = await tx
    .insert(clientContacts)
    .values(
      residents.map((c) => ({
        clientId: c.id,
        name: person.name,
        relationship: "facility" as const,
        detail: person.detail,
        phone: place.phone,
        email: person.email,
        language: "en" as const,
        contactBy: ["call", "email"] as ("call" | "email")[],
        houseManager: true,
      })),
    )
    .returning({ id: clientContacts.id, clientId: clientContacts.clientId });
  made += rows.length;

  // Where a plan asks for the facility's signature, one resident's waits for it.
  for (const k of rows) {
    const [t] = (await freeTemplates(tx, k.clientId, "facility")).filter((x) => x.signerRoles.includes("facility"));
    if (!t) continue;
    const c = await who(tx, k.clientId);
    const before = t.signerRoles.filter((role) => role !== "facility").length;
    await version(tx, r, c, t, { n: 1, status: "signing", createdDays: 9, signed: before, facility: { name: person.name, contactId: k.id } });
    made++;
    break;
  }
  // Residents' final plans the facility can read: the seed's own, or one made here.
  const [readable] = await tx
    .select({ id: plans.id })
    .from(plans)
    .where(and(inArray(plans.clientId, residents.map((c) => c.id)), eq(plans.status, "final")))
    .limit(1);
  if (!readable && residents[0]) {
    const [t] = await freeTemplates(tx, residents[0].id, "facility");
    if (t) {
      await version(tx, r, await who(tx, residents[0].id), t, { n: 1, status: "final", createdDays: 90, finalDays: 75 });
      made++;
    }
  }
  return made;
}

/** PORTAL-04: the home's three shifts a day. */
const SHIFTS: { start: string; end: string; nextDay: boolean }[] = [
  { start: "07:00", end: "15:00", nextDay: false },
  { start: "15:00", end: "23:00", nextDay: false },
  { start: "23:00", end: "07:00", nextDay: true },
];
/**
 * The house manager's own courses (who -1) and her staff's (an index into portalHouseStaff): the first `done`
 * lessons finished. She takes the staff course, never a family's.
 */
const HOUSE_COURSES: { who: number; course: string; daysAgo: number; done: number | "all" }[] = [
  { who: -1, course: "de-escalation-basics", daysAgo: 6, done: 1 },
  { who: 0, course: "de-escalation-basics", daysAgo: 20, done: "all" },
  { who: 1, course: "de-escalation-basics", daysAgo: 20, done: 2 },
  { who: 2, course: "de-escalation-basics", daysAgo: 6, done: 0 },
  { who: 3, course: "de-escalation-basics", daysAgo: 20, done: "all" },
];

/** A local day and clock, offset in days from today, in the agency's time zone (the session's). */
const at = (days: number, clock: string) => sql`((current_date + ${days}::int)::timestamp + ${clock}::time)::timestamptz`;

type Home = { id: string; clientId: string; facilityId: string | null };
/** Each person's contact row on the first resident, by index into portalHouseStaff; -1 is the house manager. */
type RowOf = (who: number) => string | undefined;

/**
 * PORTAL-04, every run: the facility contact is her home's house manager (dev had her before the mark
 * existed), with four staff at the home, a course for each, and a shift roster from yesterday to a week
 * ahead. A family course an earlier seed gave her is ended. Returns how many rows were made, marked or ended.
 */
export async function seedHouse(tx: Tx): Promise<number> {
  const marked = await tx
    .update(clientContacts)
    .set({ houseManager: true })
    .where(and(eq(clientContacts.email, portalFacilityContact.email), eq(clientContacts.relationship, "facility"), eq(clientContacts.houseManager, false)))
    .returning({ id: clientContacts.id });
  const mine = await tx
    .select({ id: clientContacts.id, clientId: clientContacts.clientId, phone: clientContacts.phone, facilityId: clients.facilityId })
    .from(clientContacts)
    .innerJoin(clients, eq(clients.id, clientContacts.clientId))
    .where(and(eq(clientContacts.email, portalFacilityContact.email), eq(clientContacts.relationship, "facility"), isNull(clientContacts.archivedAt), eq(clients.status, "active")))
    .orderBy(asc(clients.lastName), asc(clients.firstName));
  const home = mine[0];
  if (!home) return marked.length;
  const people = await houseStaff(tx, mine);
  const rows = await tx
    .select({ id: clientContacts.id, email: clientContacts.email })
    .from(clientContacts)
    .where(and(eq(clientContacts.clientId, home.clientId), inArray(clientContacts.email, portalHouseStaff.map((p) => p.email)), isNull(clientContacts.archivedAt)));
  const rowOf: RowOf = (who) => (who < 0 ? home.id : rows.find((s) => s.email === portalHouseStaff[who]!.email)?.id);
  const given = await houseCourses(tx, home, rowOf);
  const ended = await endFamilyCourses(tx);
  const shifts = rows.length === portalHouseStaff.length ? await houseRoster(tx, home, rowOf) : 0;
  return marked.length + people + given + ended + shifts;
}

/** Courses written for a family. An earlier seed gave her Parent training; she is a house manager, not a parent. */
const FAMILY_COURSES = ["parent-training"];

/** Ends a family course still open on any of her rows. Returns how many; 0 once dev is fixed. */
async function endFamilyCourses(tx: Tx): Promise<number> {
  const ended = await tx
    .update(courseEnrollments)
    .set({ endedAt: sql`now()` })
    .where(
      and(
        isNull(courseEnrollments.endedAt),
        inArray(courseEnrollments.contactId, tx.select({ id: clientContacts.id }).from(clientContacts).where(eq(clientContacts.email, portalFacilityContact.email))),
        inArray(courseEnrollments.courseId, tx.select({ id: courses.id }).from(courses).where(inArray(courses.key, FAMILY_COURSES))),
      ),
    )
    .returning({ id: courseEnrollments.id });
  return ended.length;
}

/** The staff: a facility contact row on each of her residents, as hers are. A row there already, even archived, is kept. */
async function houseStaff(tx: Tx, mine: { clientId: string; phone: string | null }[]): Promise<number> {
  const had = await tx.select({ clientId: clientContacts.clientId, email: clientContacts.email }).from(clientContacts).where(inArray(clientContacts.email, portalHouseStaff.map((p) => p.email)));
  const missing = portalHouseStaff.flatMap((p) => mine.filter((k) => !had.some((h) => h.email === p.email && h.clientId === k.clientId)).map((k) => ({ p, k })));
  if (!missing.length) return 0;
  await tx.insert(clientContacts).values(
    missing.map(({ p, k }) => ({
      clientId: k.clientId,
      name: p.name,
      relationship: "facility" as const,
      detail: "Direct support staff",
      phone: k.phone,
      email: p.email,
      language: "en" as const,
      contactBy: ["call"] as "call"[],
    })),
  );
  return missing.length;
}

/** Their courses, on the first resident. One already given to the person, on any resident, is left with its progress. */
async function houseCourses(tx: Tx, home: Home, rowOf: RowOf): Promise<number> {
  const [ops] = await tx.select({ id: staff.id }).from(staff).where(and(eq(staff.title, "Operations manager"), eq(staff.active, true)));
  let made = 0;
  for (const g of HOUSE_COURSES) {
    const contactId = rowOf(g.who);
    const [course] = await tx.select({ id: courses.id }).from(courses).where(and(eq(courses.key, g.course), isNull(courses.archivedAt)));
    if (!contactId || !course) continue;
    const email = g.who < 0 ? portalFacilityContact.email : portalHouseStaff[g.who]!.email;
    const [given] = await tx
      .select({ id: courseEnrollments.id })
      .from(courseEnrollments)
      .innerJoin(clientContacts, eq(clientContacts.id, courseEnrollments.contactId))
      .where(and(eq(courseEnrollments.courseId, course.id), eq(clientContacts.email, email), isNull(courseEnrollments.endedAt)))
      .limit(1);
    if (given) continue;
    const lessons = await tx
      .select({ id: courseLessons.id })
      .from(courseLessons)
      .where(and(eq(courseLessons.courseId, course.id), isNull(courseLessons.archivedAt)))
      .orderBy(asc(courseLessons.position));
    const done = g.done === "all" ? lessons : lessons.slice(0, g.done);
    const [e] = await tx
      .insert(courseEnrollments)
      .values({
        courseId: course.id,
        clientId: home.clientId,
        contactId,
        assignedBy: ops?.id ?? null,
        assignedAt: sql`now() - make_interval(days => ${g.daysAgo})`,
        completedAt: done.length === lessons.length ? sql`now() - make_interval(days => ${g.daysAgo - done.length})` : null,
      })
      .returning({ id: courseEnrollments.id });
    if (done.length) {
      await tx.insert(lessonCompletions).values(done.map((l, i) => ({ enrollmentId: e!.id, lessonId: l.id, completedAt: sql`now() - make_interval(days => ${g.daysAgo - i - 1})` })));
    }
    made++;
  }
  return made;
}

/**
 * The roster from yesterday to a week ahead: three of the four on each day, each a shift later than the day
 * before, so no one is on twice at once. The turn counts from a fixed Monday, so days filled on different runs
 * agree. A day with any shift on it is left as it is, so a reviewer's changes stay.
 */
async function houseRoster(tx: Tx, home: Home, rowOf: RowOf): Promise<number> {
  if (!home.facilityId) return 0;
  const [t] = await tx.execute<{ n: number }>(sql`select (current_date - date '2000-01-03')::int as n`);
  const days = await tx.execute<{ d: number }>(sql`
    select distinct (starts_at::date - current_date)::int as d from app.facility_shifts
    where facility_id = ${home.facilityId} and starts_at >= ${at(-1, "00:00")} and starts_at < ${at(7, "00:00")}`);
  const filled = new Set(days.map((x) => x.d));
  let made = 0;
  for (let d = -1; d <= 6; d++) {
    if (filled.has(d)) continue;
    await tx.insert(facilityShifts).values(
      SHIFTS.map((s, k) => ({
        facilityId: home.facilityId!,
        contactId: rowOf((t!.n + d + k) % portalHouseStaff.length)!,
        startsAt: at(d, s.start),
        endsAt: at(s.nextDay ? d + 1 : d, s.end),
        createdByContact: home.id,
      })),
    );
    made += SHIFTS.length;
  }
  return made;
}
