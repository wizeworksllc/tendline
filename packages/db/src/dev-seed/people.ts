// Local development only: a synthetic team and contacts for every client not
// discharged (CLIENT-01, CLIENT-05). Consultants who visit the client join the
// team; some clients get a crisis line backup and a past member. Contacts are
// a guardian or parent, and for some a day program or school with a release.
import { and, asc, eq, inArray, ne, sql } from "drizzle-orm";
import type { ContactMethod, ContactRelationship } from "@tendline/contracts";
import type { Tx } from "../client.ts";
import { clientContacts, clientTeam, clients, staff, visits } from "../schema.ts";
import { FIRST_NAMES } from "./names.ts";
import { random } from "./random.ts";

const SPEAKS_FOR: [ContactRelationship, string, number][] = [
  ["parent", "Mother", 5],
  ["parent", "Father", 2],
  ["guardian", "Aunt", 1.5],
  ["guardian", "Grandmother", 1.5],
  ["conservator", "Conservator", 1],
];
const PLACES: [ContactRelationship, string, string][] = [
  ["school", "Roosevelt Middle School", "Ms. Carter, case manager"],
  ["school", "Lincoln High School", "Mr. Ruiz, special education"],
  ["family", "", "Older sister"],
];
/**
 * A facility contact is a person who works there, named, with the place in the detail: the portal lists a home's
 * facility contacts as its staff (PORTAL-04), so a row named after the home would read as a staff member.
 */
const FACILITIES: [string, string][] = [
  ["Valley Oak Day Program", "weekdays 8 to 2"],
  ["Sunrise Group Home", "house staff"],
];
const STAFF_SURNAMES = ["Ortiz", "Bell", "Haddad", "Kim", "Fischer", "Abara"];
const NOTES = ["Weekday visits", "Weekend visits", "After-school visits", "Visits at the day program"];

export async function seedPeople(tx: Tx, slug: string): Promise<number> {
  const r = random(`${slug}:people`);
  // Every run: an earlier seed named a facility contact after the place itself; it becomes a person who works there.
  const placeRows = await tx
    .select({ id: clientContacts.id, name: clientContacts.name, detail: clientContacts.detail })
    .from(clientContacts)
    .where(and(eq(clientContacts.relationship, "facility"), inArray(clientContacts.name, FACILITIES.map(([place]) => place))));
  for (const k of placeRows) {
    const about = k.detail === "House manager" ? "house staff" : k.detail.charAt(0).toLowerCase() + k.detail.slice(1);
    await tx.update(clientContacts).set({ name: `${r.pick(FIRST_NAMES)} ${r.pick(STAFF_SURNAMES)}`, detail: `${k.name}, ${about}` }).where(eq(clientContacts.id, k.id));
  }
  const existing = await tx.select({ id: clientTeam.id }).from(clientTeam).limit(1);
  if (existing.length) return placeRows.length;
  const people = await tx.select({ id: staff.id, roles: staff.roles, active: staff.active }).from(staff);
  const backups = people.filter((p) => p.active && p.roles.includes("crisis"));
  const formers = people.filter((p) => p.roles.includes("consultant"));
  const list = await tx.select().from(clients).where(ne(clients.status, "discharged")).orderBy(asc(clients.lastName));
  let made = 0;
  for (const c of list) {
    // Who visits the client, and since when.
    const seen = await tx
      .select({ staffId: visits.staffId, first: sql<string>`min(${visits.scheduledStart})::date::text`, n: sql<number>`count(*)::int` })
      .from(visits)
      .where(eq(visits.clientId, c.id))
      .groupBy(visits.staffId)
      .orderBy(sql`count(*) desc`);
    const active = new Set(people.filter((p) => p.active).map((p) => p.id));
    for (const [i, v] of seen.filter((v) => active.has(v.staffId)).slice(0, 2).entries()) {
      await tx.insert(clientTeam).values({ clientId: c.id, staffId: v.staffId, role: "consultant", note: NOTES[i] ?? "", startedOn: v.first });
      made++;
    }
    if (backups.length && r.next() < 0.5) {
      const b = r.pick(backups);
      if (!seen.slice(0, 2).some((v) => v.staffId === b.id)) {
        await tx.insert(clientTeam).values({ clientId: c.id, staffId: b.id, role: "crisis_backup", note: "After-hours backup", startedOn: sql`current_date - ${r.int(30, 300)}::int` });
        made++;
      }
    }
    if (formers.length && r.next() < 0.35) {
      const f = r.pick(formers);
      const ended = r.int(40, 200);
      await tx.insert(clientTeam).values({
        clientId: c.id,
        staffId: f.id,
        role: "consultant",
        note: "Weekday visits",
        startedOn: sql`current_date - ${ended + r.int(60, 300)}::int`,
        endedOn: sql`current_date - ${ended}::int`,
      });
      made++;
    }

    // Who speaks for the client, then a place or relative with a release for some.
    const [rel, detail] = r.weighted(SPEAKS_FOR.map(([k, d, w]) => [[k, d] as const, w]));
    const phone = () => `(559) 555-${String(r.int(1000, 9999))}`;
    const methods: ContactMethod[] = r.next() < 0.7 ? ["text", "call"] : ["call"];
    await tx.insert(clientContacts).values({
      clientId: c.id,
      name: rel === "conservator" ? `${r.pick(FIRST_NAMES)} ${r.pick(["Moreno", "Kaur", "Nguyen", "Price"])}` : `${r.pick(FIRST_NAMES)} ${c.lastName}`,
      relationship: rel,
      detail,
      phone: phone(),
      email: r.next() < 0.5 ? `family.${c.lastName.toLowerCase().normalize("NFD").replace(/[^a-z]/g, "")}@example.test` : null,
      language: c.language,
      contactBy: methods,
    });
    made++;
    if (r.next() < 0.55) {
      const facility = r.next() < 0.4 ? r.pick(FACILITIES) : null;
      const [kind, place, about]: [ContactRelationship, string, string] = facility ? ["facility", "", `${facility[0]}, ${facility[1]}`] : r.pick(PLACES);
      const name = facility ? `${r.pick(FIRST_NAMES)} ${r.pick(STAFF_SURNAMES)}` : place || `${r.pick(FIRST_NAMES)} ${c.lastName}`;
      // Most releases run a year; a few have run out, so the screen shows one to renew.
      const ends = r.next() < 0.2 ? -r.int(5, 60) : r.int(60, 330);
      await tx.insert(clientContacts).values({
        clientId: c.id,
        name,
        relationship: kind,
        detail: about,
        phone: phone(),
        language: "en",
        contactBy: ["call"],
        releaseExpiresOn: sql`current_date + ${ends}::int`,
      });
      made++;
    }
  }
  return made;
}
