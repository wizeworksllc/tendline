// Local development only: what the portal's two made-up logins see
// (PORTAL-01 to PORTAL-03). The family contact (the browser tests' family
// login) gets a final plan to read and one waiting for their signature. A
// facility's house manager becomes a contact for each resident there, with a
// plan waiting for the facility's signature where the agency's plans ask for
// one. dev-logins then lets both into the portal.
import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import type { PlanType } from "@tendline/contracts";
import type { Tx } from "../client.ts";
import { clientContacts, clients, facilities, planSigners, planTemplates, plans, staff } from "../schema.ts";
import { portalFacilityContact, PORTAL_FAMILY_EMAIL } from "./names.ts";
import { random } from "./random.ts";
import { version, type Who } from "./plans.ts";

/** A facility with fewer residents than this gets more, so its contact has several to look after. */
const RESIDENTS = 3;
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
  let made = 0;

  // The family: per client of theirs, a final plan and one sent to them to sign.
  const family = await tx
    .select({ id: clientContacts.id, name: clientContacts.name, clientId: clientContacts.clientId })
    .from(clientContacts)
    .innerJoin(clients, eq(clients.id, clientContacts.clientId))
    .where(and(eq(clientContacts.email, PORTAL_FAMILY_EMAIL), isNull(clientContacts.archivedAt), eq(clients.status, "active")));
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

  // The facility contact: one contact row per resident.
  const [known] = await tx.select({ id: clientContacts.id }).from(clientContacts).where(eq(clientContacts.email, portalFacilityContact.email)).limit(1);
  if (known) return made;
  const places = await tx
    .select({ id: facilities.id, type: facilities.type, phone: facilities.phone, residents: sql<number>`count(${clients.id})::int` })
    .from(facilities)
    .leftJoin(clients, and(eq(clients.facilityId, facilities.id), eq(clients.status, "active")))
    .where(eq(facilities.active, true))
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
        name: portalFacilityContact.name,
        relationship: "facility" as const,
        detail: place.type === "day_program" ? "Program director" : portalFacilityContact.detail,
        phone: place.phone,
        email: portalFacilityContact.email,
        language: "en" as const,
        contactBy: ["call", "email"] as ("call" | "email")[],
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
    await version(tx, r, c, t, { n: 1, status: "signing", createdDays: 9, signed: before, facility: { name: portalFacilityContact.name, contactId: k.id } });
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
