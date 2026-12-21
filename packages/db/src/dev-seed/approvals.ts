// Local development only: the approval history for the synthetic visits.
// Verified visits were approved automatically at check-out; flagged ones were
// approved, or sent back, by a BCBA who did not do the visit. Flagged visits
// waiting for review mostly carry the consultant's explanation.
import { eq, inArray } from "drizzle-orm";
import type { VisitFlagCode } from "@tendline/contracts";
import type { Tx } from "../client.ts";
import { approvals, staff, visits } from "../schema.ts";
import { random } from "./random.ts";

const EXPLANATIONS: Partial<Record<VisitFlagCode, string[]>> = {
  OUTSIDE_RADIUS: [
    "Session held at the park for the community outing goal in the plan. Parent present the whole time.",
    "Met at the grandmother's house this week. The family told the coordinator.",
    "Worked on the bus-riding goal, so we checked in at the bus stop.",
  ],
  MANUAL_CHECKIN: ["The binder was at the grandmother's house.", "The family could not find the binder. A new code page is requested."],
  DURATION_UNUSUAL: ["The client was in crisis at the end of the session, so I stayed until the parent got home.", "Long session agreed with the BCBA for the new toileting routine."],
  OFF_SCHEDULE: ["The family asked to start later because of a doctor's appointment.", "Traffic on Highway 99. I told the family I would be late."],
  LOW_GPS_ACCURACY: ["The apartment is in a basement unit and the phone had poor signal."],
  UNITS_EXCEEDED: ["The renewal is requested. The coordinator said it is approved but not yet sent."],
};
const SEND_BACK = [
  "Add the behavior counts for the second half of the session.",
  "The note says the parent was not present. Please confirm who was there.",
  "Explain why the visit was held away from the home address.",
];

export async function seedApprovals(tx: Tx, slug: string): Promise<number> {
  const existing = await tx.select({ id: approvals.id }).from(approvals).limit(1);
  if (existing.length) return 0;
  const r = random(`${slug}:approvals`);
  const reviewers = (await tx.select().from(staff).where(eq(staff.active, true))).filter((s) => s.roles.includes("bcba"));
  const done = await tx
    .select()
    .from(visits)
    .where(inArray(visits.status, ["submitted", "approved", "sent_back"]));

  const rows: (typeof approvals.$inferInsert)[] = [];
  for (const v of done) {
    const out = v.checkOutAt ?? v.scheduledEnd;
    const reviewer = reviewers.filter((p) => p.id !== v.staffId);
    const later = (hours: number) => new Date(out.getTime() + hours * 3_600_000);
    const code = v.flags[0]?.code;
    if (v.status === "approved" && v.verification === "verified") {
      rows.push({ visitId: v.id, decision: "auto_approved", decidedAt: later(0.1) });
    } else if (v.status === "approved" && reviewer.length) {
      rows.push({ visitId: v.id, decision: "approved", decidedBy: r.pick(reviewer).id, decidedAt: later(r.int(4, 40)) });
    } else if (v.status === "sent_back" && reviewer.length) {
      rows.push({ visitId: v.id, decision: "sent_back", comment: r.pick(SEND_BACK), decidedBy: r.pick(reviewer).id, decidedAt: later(r.int(4, 40)) });
    }
    const words = code ? EXPLANATIONS[code] : undefined;
    if (v.verification === "flagged" && words && r.next() < 0.75) {
      await tx.update(visits).set({ explanation: r.pick(words) }).where(eq(visits.id, v.id));
    }
  }
  for (let i = 0; i < rows.length; i += 200) await tx.insert(approvals).values(rows.slice(i, i + 200));
  return rows.length;
}
