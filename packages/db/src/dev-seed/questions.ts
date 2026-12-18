// Local development only: synthetic questions to the office (CONTENT-10).
// Staff ask how things work; the office answered some and left some waiting.
import { eq, sql } from "drizzle-orm";
import type { Tx } from "../client.ts";
import { officeQuestions, staff } from "../schema.ts";
import { random } from "./random.ts";

const ASKED: [string, string | null][] = [
  ["Do we get paid for the drive between two visits on the same day?", "Yes. The miles between visits are paid at the agency rate; save them on the second visit. The drive from home to the first visit is not paid."],
  ["Where do I find the form for a change of address?", "There is no form. Tell Operations your new address and they update your staff record."],
  ["Can a family member sign the session note when the parent is not home?", "Only a parent, guardian or another adult named on the client's contacts can sign. If nobody is there, note it and the office follows up."],
  ["How many days do I have to finish a session note?", null],
  ["Is the holiday party on the Friday or the Saturday this year?", null],
];

export async function seedQuestions(tx: Tx, slug: string): Promise<number> {
  const existing = await tx.select({ id: officeQuestions.id }).from(officeQuestions).limit(1);
  if (existing.length) return 0;
  const r = random(`${slug}:questions`);
  const people = await tx.select({ id: staff.id, roles: staff.roles }).from(staff).where(eq(staff.active, true));
  const askers = people.filter((p) => p.roles.includes("consultant") || p.roles.includes("bcba"));
  const office = people.filter((p) => p.roles.includes("owner") || p.roles.includes("operations"));
  if (!askers.length || !office.length) return 0;
  for (const [n, [question, answer]] of ASKED.entries()) {
    const daysAgo = 20 - n * 4;
    await tx.insert(officeQuestions).values({
      askedBy: r.pick(askers).id,
      question,
      askedAt: sql`now() - make_interval(days => ${daysAgo}::int)`,
      answer: answer ?? "",
      answeredBy: answer ? r.pick(office).id : null,
      answeredAt: answer ? sql`now() - make_interval(days => ${daysAgo - 1}::int)` : null,
    });
  }
  return ASKED.length;
}
