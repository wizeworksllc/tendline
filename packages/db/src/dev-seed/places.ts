// Local development only: who the office assigned to a Regional Center or
// community partner (VISIT-18). The tester consultants each get a home or day
// program, and go on the team of the clients they visit, with one of those
// clients at another place, so their lists show both reasons a place is there.
// Every run adds only what is missing.
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import type { Tx } from "../client.ts";
import { clients, clientTeam, customers, facilities, placeAssignments, regionalCenters, staff, visits } from "../schema.ts";
import { TESTER_STAFF } from "./names.ts";
import { random } from "./random.ts";

/** Returns lines to print. */
export async function seedPlaces(tx: Tx, slug: string): Promise<string[]> {
  const lines: string[] = [];
  const names = TESTER_STAFF.filter((p) => p.roles.includes("consultant")).map((p) => p.name);
  const testers = await tx.select({ id: staff.id }).from(staff).where(and(inArray(staff.name, names), eq(staff.active, true))).orderBy(asc(staff.name));
  const places = await tx.select({ id: facilities.id }).from(facilities).where(eq(facilities.active, true)).orderBy(asc(facilities.name));

  let joined = 0;
  for (const [k, t] of testers.entries()) {
    const theirs = await tx
      .select({ id: visits.clientId, first: sql<string>`least(min(${visits.scheduledStart})::date, current_date)::text`, facility: clients.facilityId })
      .from(visits)
      .innerJoin(clients, eq(clients.id, visits.clientId))
      .where(and(eq(visits.staffId, t.id), sql`${visits.status} <> 'cancelled'`))
      .groupBy(visits.clientId, clients.facilityId)
      .orderBy(asc(visits.clientId));
    for (const c of theirs) {
      const added = await tx
        .insert(clientTeam)
        .values({ clientId: c.id, staffId: t.id, role: "consultant", note: "Weekday visits", startedOn: c.first })
        .onConflictDoNothing()
        .returning({ id: clientTeam.id });
      joined += added.length;
    }
    const at = places[(k + 1) % places.length];
    if (at && theirs.length && theirs.every((c) => c.facility === null)) {
      await tx.update(clients).set({ facilityId: at.id }).where(eq(clients.id, theirs[0]!.id));
    }
  }
  if (joined) lines.push(`${joined} places on a team for the tester consultants`);

  const [had] = await tx.select({ id: placeAssignments.id }).from(placeAssignments).limit(1);
  if (had) return lines;
  const r = random(`${slug}:places`);
  const centers = await tx.select({ id: regionalCenters.id }).from(regionalCenters).where(eq(regionalCenters.active, true)).orderBy(asc(regionalCenters.name));
  const billed = await tx
    .select({ id: customers.id })
    .from(customers)
    .where(and(eq(customers.active, true), sql`not exists (select 1 from app.facilities f where f.customer_id = ${customers.id})`))
    .orderBy(asc(customers.name));
  const people = await tx
    .select({ id: staff.id })
    .from(staff)
    .where(and(eq(staff.active, true), sql`'consultant' = any(${staff.roles})`))
    .orderBy(asc(staff.name));
  if (!people.length) return lines;
  const rows: (typeof placeAssignments.$inferInsert)[] = [];
  const started = () => new Date(Date.now() - r.int(10, 200) * 86_400_000).toISOString().slice(0, 10);
  const given = new Set<string>();
  const give = (staffId: string, place: { regionalCenterId?: string; facilityId?: string; customerId?: string }) => {
    const key = `${staffId}:${Object.values(place)[0]}`;
    if (given.has(key)) return;
    given.add(key);
    rows.push({ staffId, ...place, startedOn: started() });
  };
  for (const [k, t] of testers.entries()) {
    if (places.length) give(t.id, { facilityId: places[k % places.length]!.id });
    if (k % 2 === 0 && billed.length) give(t.id, { customerId: billed[(k / 2) % billed.length]!.id });
    if (k % 2 === 1 && centers.length) give(t.id, { regionalCenterId: centers[((k - 1) / 2) % centers.length]!.id });
  }
  for (const p of places) give(r.pick(people).id, { facilityId: p.id });
  for (const c of centers) give(r.pick(people).id, { regionalCenterId: c.id });
  for (const c of billed) give(r.pick(people).id, { customerId: c.id });
  if (rows.length) await tx.insert(placeAssignments).values(rows);
  lines.push(`${rows.length} people assigned to centers and partners`);
  return lines;
}
