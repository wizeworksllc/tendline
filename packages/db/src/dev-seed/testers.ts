// Local development only (PLAT-10): sign-ins for an agency's own testers on dev, two for each role
// (names.ts). Two-step sign-in ties an account to one phone, so a tester cannot share the team's.
// Each tester BCBA supervises four clients. Each tester consultant sees two of them, with a visit
// every weekday this week and next, so a visit a tester sends in reaches a tester BCBA to approve.
// Each tester parent is a contact of a tester consultant's client, with a plan to read and one to
// sign; each tester house manager looks after a home of their own. This runs last in a seed run, so
// the rest of the seed is the same with or without it. Every run adds only what is missing.
import { and, asc, eq, inArray, isNull, notInArray, or, sql } from "drizzle-orm";
import type { Tx } from "../client.ts";
import { authorizations, clientContacts, clients, staff, visits } from "../schema.ts";
import { FIELD_LOGIN, PORTAL_FAMILY_EMAIL, portalFacilityContact, REVIEW_LOGIN, TESTER_HOUSE_MANAGERS, TESTER_PARENTS, TESTER_STAFF } from "./names.ts";
import { facilityContact, familyPlans } from "./portal.ts";
import { random } from "./random.ts";
import { forConsultants } from "./supervisor-visits.ts";

/** How many clients each tester BCBA supervises: two for each of their two consultants. */
const CLIENTS_PER_BCBA = 4;
/** Each consultant's two clients: the first at 9 AM, the second at 2 PM, for 90 minutes. */
const VISIT_TIMES = ["09:00", "14:00"];
const VISIT_MINUTES = 90;
/** Today and the next 13 days: this week and next. */
const DAYS = 14;

const emailOf = (name: string, slug: string) =>
  `${name.toLowerCase().normalize("NFD").replace(/[^\p{L}\s]/gu, "").replace(/\s+/g, ".")}@${slug}.example.org`;

/** Returns lines to print. */
export async function seedTesters(tx: Tx, slug: string): Promise<string[]> {
  const lines: string[] = [];
  const r = random(`${slug}:testers`);

  // The people. Office staff and BCBAs report to the first tester Operations manager.
  const known = new Map(
    (await tx.select({ id: staff.id, email: staff.email }).from(staff).where(inArray(staff.email, TESTER_STAFF.map((p) => emailOf(p.name, slug))))).map((s) => [s.email, s.id]),
  );
  const fresh = TESTER_STAFF.filter((p) => !known.has(emailOf(p.name, slug)));
  if (fresh.length) {
    const rows = await tx
      .insert(staff)
      .values(
        fresh.map((p) => ({
          name: p.name,
          email: emailOf(p.name, slug),
          roles: p.roles,
          title: p.title,
          region: "CV North",
          phone: `(559) 555-03${String(TESTER_STAFF.indexOf(p)).padStart(2, "0")}`,
          languages: ["en" as const],
          startDate: sql<string>`current_date - 30`,
        })),
      )
      .returning({ id: staff.id, email: staff.email });
    for (const s of rows) known.set(s.email!, s.id);
    lines.push(`${fresh.length} tester sign-ins`);
  }
  const idOf = (role: string, n: number) => known.get(emailOf(TESTER_STAFF.filter((p) => p.roles[0] === role)[n]!.name, slug))!;
  const ops = idOf("operations", 0);
  const bcbas = [idOf("bcba", 0), idOf("bcba", 1)];
  const consultants = TESTER_STAFF.filter((p) => p.roles.includes("consultant")).map((p) => known.get(emailOf(p.name, slug))!);
  if (fresh.length) {
    for (const p of fresh) {
      const id = known.get(emailOf(p.name, slug))!;
      const k = consultants.indexOf(id);
      const supervisor = k >= 0 ? bcbas[k % 2]! : p.roles.includes("owner") || id === ops ? null : ops;
      if (supervisor) await tx.update(staff).set({ supervisorId: supervisor }).where(eq(staff.id, id));
    }
  }

  // Each tester BCBA's clients: active, with an active authorization, living at home, and not a
  // client the browser tests' family, house manager or consultants see.
  const theirs = (
    await tx
      .select({ id: clientContacts.clientId })
      .from(clientContacts)
      .where(inArray(clientContacts.email, [PORTAL_FAMILY_EMAIL, portalFacilityContact.email]))
  ).map((c) => c.id);
  const fieldIds = (await tx.select({ id: staff.id }).from(staff).where(inArray(staff.name, [FIELD_LOGIN, REVIEW_LOGIN]))).map((s) => s.id);
  if (fieldIds.length) theirs.push(...(await tx.selectDistinct({ id: visits.clientId }).from(visits).where(inArray(visits.staffId, fieldIds))).map((v) => v.id));
  const caseload: string[][] = [];
  for (const bcba of bcbas) {
    const mine = await tx.select({ id: clients.id }).from(clients).where(and(eq(clients.bcbaId, bcba), eq(clients.status, "active"))).orderBy(asc(clients.lastName), asc(clients.firstName), asc(clients.id));
    if (mine.length < CLIENTS_PER_BCBA) {
      const more = await tx
        .select({ id: clients.id })
        .from(clients)
        .where(
          and(
            eq(clients.status, "active"),
            isNull(clients.facilityId),
            theirs.length ? notInArray(clients.id, theirs) : undefined,
            or(isNull(clients.bcbaId), notInArray(clients.bcbaId, bcbas)),
            sql`exists (select 1 from app.authorizations a where a.client_id = ${clients.id} and a.status = 'active' and a.end_date >= current_date)`,
          ),
        )
        .orderBy(asc(clients.lastName), asc(clients.firstName), asc(clients.id))
        .limit(CLIENTS_PER_BCBA - mine.length);
      if (more.length) {
        await tx.update(clients).set({ bcbaId: bcba }).where(inArray(clients.id, more.map((m) => m.id)));
        lines.push(`${more.length} clients for a tester BCBA`);
      }
      mine.push(...more);
    }
    caseload.push(mine.map((m) => m.id));
  }

  // A visit at each consultant's two clients every weekday, where the client has none that day.
  const days = await tx.execute<{ n: number }>(sql`select n from generate_series(0, ${DAYS - 1}::int) n where extract(isodow from current_date + n) <= 5`);
  let booked = 0;
  for (const [k, consultant] of consultants.entries()) {
    const own = caseload[k % 2]!.slice(Math.floor(k / 2) * 2, Math.floor(k / 2) * 2 + 2);
    for (const [c, clientId] of own.entries()) {
      const [auth] = await tx
        .select({ id: authorizations.id, startDate: authorizations.startDate, endDate: authorizations.endDate })
        .from(authorizations)
        .where(and(eq(authorizations.clientId, clientId), eq(authorizations.status, "active"), forConsultants))
        .orderBy(asc(authorizations.number))
        .limit(1);
      if (!auth) continue;
      for (const { n } of days) {
        const start = sql<Date>`((current_date + ${n}::int)::timestamp + ${VISIT_TIMES[c]!}::time)::timestamptz`;
        const [ok] = await tx.execute<{ ok: boolean }>(sql`
          select ${start} > now()
             and (current_date + ${n}::int) between ${auth.startDate}::date and ${auth.endDate}::date
             and not exists (select 1 from app.visits v where v.client_id = ${clientId} and v.status <> 'cancelled'
                             and v.scheduled_start::date = current_date + ${n}::int) as ok`);
        if (!ok?.ok) continue;
        await tx.insert(visits).values({
          clientId,
          staffId: consultant,
          authorizationId: auth.id,
          scheduledStart: start,
          scheduledEnd: sql<Date>`${start} + make_interval(mins => ${VISIT_MINUTES}::int)`,
          locationType: "home",
        });
        booked++;
      }
    }
  }
  if (booked) lines.push(`${booked} visits booked for the tester consultants`);

  // The parents: a contact of the first client of each of the first two consultants, then their plans.
  for (const [i, parent] of TESTER_PARENTS.entries()) {
    const clientId = caseload[i % 2]![0];
    if (!clientId) continue;
    const [has] = await tx.select({ id: clientContacts.id }).from(clientContacts).where(eq(clientContacts.email, parent.email)).limit(1);
    if (!has) {
      await tx.insert(clientContacts).values({
        clientId,
        name: parent.name,
        relationship: "parent",
        phone: `(559) 555-04${String(i).padStart(2, "0")}`,
        email: parent.email,
        language: "en",
        contactBy: ["call", "email"],
      });
      lines.push(`tester parent ${parent.name}`);
    }
    const plans = await familyPlans(tx, r, parent.email);
    if (plans) lines.push(`${plans} plans for ${parent.name}`);
  }

  // The house managers, each at a home with no house manager yet.
  for (const person of TESTER_HOUSE_MANAGERS) {
    const made = await facilityContact(tx, r, person);
    if (made) lines.push(`${made} contacts and plans for ${person.name}`);
  }
  return lines;
}
