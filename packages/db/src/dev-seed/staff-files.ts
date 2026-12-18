// Local development only: synthetic files on staff records (STAFF-05) and the
// agency's onboarding and offboarding steps with a few lists part done
// (STAFF-06). Each file is a one-page PDF that says it is synthetic, stored
// through the storage the API uses, so opening one works end to end.
import { createHash, randomUUID } from "node:crypto";
import { asc, desc, eq, isNotNull, sql } from "drizzle-orm";
import type { ChecklistKind, ChecklistWho, StaffDocumentKind } from "@tendline/contracts";
import type { Tx } from "../client.ts";
import { checklistSteps, staff, staffChecklistItems, staffDocuments } from "../schema.ts";
import { syntheticPdf, type PutFile } from "./documents.ts";
import { random } from "./random.ts";

const FILES: { kind: StaffDocumentKind; title: string; file: string; chance: number; years: number | null }[] = [
  { kind: "offer_letter", title: "Offer letter", file: "offer-letter-signed.pdf", chance: 0.9, years: null },
  { kind: "id", title: "Driver license", file: "license-scan.pdf", chance: 0.7, years: 4 },
  { kind: "background_check", title: "Live Scan clearance", file: "live-scan.pdf", chance: 0.6, years: null },
  { kind: "tax_form", title: "W-4", file: "w4.pdf", chance: 0.5, years: null },
  { kind: "certificate", title: "CPR and First Aid card", file: "cpr-card.pdf", chance: 0.5, years: 2 },
];

const STEPS: { list: ChecklistKind; title: string; who: ChecklistWho }[] = [
  { list: "onboarding", title: "Sign the offer letter", who: "person" },
  { list: "onboarding", title: "Turn in the W-4 and I-9", who: "person" },
  { list: "onboarding", title: "Live Scan fingerprints cleared", who: "office" },
  { list: "onboarding", title: "Add to payroll", who: "office" },
  { list: "onboarding", title: "Finish the new hire course", who: "person" },
  { list: "onboarding", title: "Ride along with a senior consultant", who: "person" },
  { list: "offboarding", title: "Hand back the agency badge and any client papers", who: "person" },
  { list: "offboarding", title: "Reassign their clients", who: "office" },
  { list: "offboarding", title: "Final pay period exported", who: "office" },
  { list: "offboarding", title: "Exit conversation", who: "office" },
];

export async function seedStaffFiles(tx: Tx, slug: string, tenantId: string, put: PutFile): Promise<number> {
  const [any] = await tx.select({ n: sql<number>`count(*)::int` }).from(staffDocuments);
  if (any!.n > 0) return 0;
  const r = random(`${slug}:staff-files`);
  const office = await tx.select({ id: staff.id }).from(staff).where(sql`${staff.active} and ${staff.roles} && array['operations','owner']::text[]`);
  const people = await tx.select({ id: staff.id }).from(staff).where(eq(staff.active, true)).orderBy(asc(staff.name));
  let made = 0;
  for (const p of people) {
    for (const f of FILES) {
      if (r.next() > f.chance) continue;
      const id = randomUUID();
      const blobKey = `tenants/${tenantId}/staff/${p.id}/documents/${id}`;
      const bytes = syntheticPdf([f.title, "SYNTHETIC DEVELOPMENT DOCUMENT. Not a real record.", `Reference ${id.slice(0, 8)}`]);
      await put(blobKey, bytes, "application/pdf");
      // Some IDs and cards run out soon or have already, so the badges show.
      const expiresOn = f.years === null ? null : new Date(Date.now() + r.int(-20, f.years * 365) * 86_400_000).toISOString().slice(0, 10);
      await tx.insert(staffDocuments).values({
        id,
        staffId: p.id,
        kind: f.kind,
        title: f.title,
        fileName: f.file,
        contentType: "application/pdf",
        sizeBytes: bytes.byteLength,
        sha256: createHash("sha256").update(bytes).digest("hex"),
        blobKey,
        expiresOn,
        uploadedAt: new Date(Date.now() - r.int(5, 400) * 86_400_000),
        uploadedBy: office.length ? r.pick(office).id : null,
      });
      made++;
    }
  }
  return made;
}

/** The agency's steps, the newest three hires part way through onboarding, and anyone leaving part way through offboarding. */
export async function seedChecklists(tx: Tx, slug: string): Promise<number> {
  const [any] = await tx.select({ n: sql<number>`count(*)::int` }).from(checklistSteps);
  if (any!.n > 0) return 0;
  const r = random(`${slug}:checklists`);
  const steps = await tx
    .insert(checklistSteps)
    .values(STEPS.map((s, i) => ({ ...s, position: i })))
    .returning({ id: checklistSteps.id, list: checklistSteps.list, title: checklistSteps.title, who: checklistSteps.who, position: checklistSteps.position });
  const office = await tx.select({ id: staff.id }).from(staff).where(sql`${staff.active} and ${staff.roles} && array['operations','owner']::text[]`);
  const newest = await tx.select({ id: staff.id }).from(staff).where(eq(staff.active, true)).orderBy(desc(staff.startDate)).limit(3);
  const leaving = await tx.select({ id: staff.id }).from(staff).where(isNotNull(staff.leavesOn));
  let given = 0;
  const give = async (personId: string, list: ChecklistKind, share: number) => {
    for (const s of steps.filter((x) => x.list === list)) {
      const ticked = r.next() < share;
      const by = s.who === "person" ? personId : office.length ? r.pick(office).id : null;
      await tx.insert(staffChecklistItems).values({
        staffId: personId,
        list,
        stepId: s.id,
        title: s.title,
        who: s.who,
        position: s.position,
        givenAt: new Date(Date.now() - 21 * 86_400_000),
        tickedAt: ticked ? new Date(Date.now() - r.int(1, 20) * 86_400_000) : null,
        tickedBy: ticked ? by : null,
      });
      given++;
    }
  };
  for (const [i, p] of newest.entries()) await give(p.id, "onboarding", [0.3, 0.6, 1][i] ?? 0.5);
  for (const p of leaving) await give(p.id, "offboarding", 0.25);
  return given;
}
