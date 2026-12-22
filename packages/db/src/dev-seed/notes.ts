// Local development only: individual notes for the synthetic visits (VISIT-07).
// Every visit past review has a signed note on its service's template; about
// half of the visits checked out but still open have a draft started. Answers
// are made up from short stock sentences and the client's own plan targets.
import { and, desc, eq, inArray, isNotNull } from "drizzle-orm";
import type { NoteAnswers, NoteField, PlanRow, PlanSectionTemplate } from "@tendline/contracts";
import type { Tx } from "../client.ts";
import { authorizations, noteTemplates, plans, individualNotes, vendorServices, visits } from "../schema.ts";
import { random, type Random } from "./random.ts";

const SENTENCES = [
  "Worked on asking for a break with the picture card. Used it twice without a prompt.",
  "Parent practiced the morning routine steps with coaching. Fewer prompts than last week.",
  "Client was calm for most of the session and joined the table activity for ten minutes.",
  "Reviewed the plan steps with the caregiver and modeled the calm-down area.",
  "One short episode after a transition. Settled within five minutes with space and a lower demand.",
  "Practiced waiting for a preferred item with a visual timer. Waited two minutes on the last try.",
];
const SHORT = ["Mother and client", "Father, client and sibling", "Grandmother and client", "Group home staff and client"];
const STEPS = ["Lower your voice and give space", "Offer a choice of two calm activities", "Move to the quiet corner together"];
const BEHAVIORS = ["Elopement", "Verbal aggression", "Property destruction", "Noncompliance", "Self-injury"];

function answer(r: Random, f: NoteField, targets: string[]): NoteAnswers[string] {
  switch (f.kind) {
    case "short_text":
      return r.pick(SHORT);
    case "long_text":
      return `${r.pick(SENTENCES)} ${r.pick(SENTENCES)}`;
    case "choice":
      return r.pick(f.options!);
    case "multi_choice":
      return [...new Set([r.pick(f.options!), r.pick(f.options!)])];
    case "behaviors": {
      const from = targets.length ? targets : BEHAVIORS;
      return [...new Set([r.pick(from), r.pick(from)])];
    }
    case "plan_steps":
      return [r.pick(STEPS)];
    case "number":
      return r.int(5, 60);
    case "yes_no":
      return r.next() < 0.85;
  }
}

/**
 * VISIT-07: the note's "Location of session" agrees with where the visit was
 * booked (home, community, facility), when the template has that choice.
 */
export function placeAnswer(r: Random, f: NoteField, location: string): NoteAnswers[string] {
  const same = f.kind === "choice" ? f.options?.find((o) => o.toLowerCase() === location) : undefined;
  return same ?? answer(r, f, []);
}

export async function seedNotes(tx: Tx, slug: string): Promise<number> {
  if ((await tx.select({ id: individualNotes.id }).from(individualNotes).limit(1)).length) return 0;
  return writeNotes(tx, random(`${slug}:notes`));
}

/** VISIT-07: a note for each checked-out visit, or only for these visits. Returns how many. */
export async function writeNotes(tx: Tx, r: Random, only?: readonly string[]): Promise<number> {
  const templates = new Map<string, typeof noteTemplates.$inferSelect>();
  for (const t of await tx.select().from(noteTemplates).orderBy(desc(noteTemplates.version))) if (!templates.has(t.service)) templates.set(t.service, t);

  const targetsOf = new Map<string, string[]>();
  for (const p of await tx.select().from(plans).where(eq(plans.status, "final")).orderBy(desc(plans.finalAt))) {
    if (targetsOf.has(p.clientId)) continue;
    const keys = (p.sections as PlanSectionTemplate[]).filter((s) => s.targets).map((s) => s.key);
    const labels = keys.flatMap((k) => ((p.content[k] ?? []) as PlanRow[]).map((row) => row.label));
    if (labels.length) targetsOf.set(p.clientId, labels);
  }

  const done = await tx
    .select({ v: visits, kind: vendorServices.kind })
    .from(visits)
    .innerJoin(authorizations, eq(authorizations.id, visits.authorizationId))
    .innerJoin(vendorServices, eq(vendorServices.id, authorizations.vendorServiceId))
    .where(and(inArray(visits.status, ["in_progress", "submitted", "approved", "sent_back", "billed", "locked"]), isNotNull(visits.checkOutAt), only ? inArray(visits.id, [...only]) : undefined));

  const rows: (typeof individualNotes.$inferInsert)[] = [];
  for (const { v, kind } of done) {
    const t = kind ? templates.get(kind) : undefined;
    if (!t) continue;
    // D-128: a note is apart from the service log. An open visit's note is often not started;
    // a submitted visit's note is mostly submitted, sometimes still a draft or never written.
    const open = v.status === "in_progress";
    if (open ? r.next() < 0.5 : r.next() < 0.05) continue;
    const draft = open || r.next() < 0.1;
    const targets = targetsOf.get(v.clientId) ?? [];
    const answers: NoteAnswers = {};
    for (const f of t.fields) {
      // A draft is half done; a submitted note answers every required field and most others.
      if (draft ? r.next() < 0.5 : !f.required && r.next() < 0.3) continue;
      answers[f.key] = f.key === "location" ? placeAnswer(r, f, v.locationType) : answer(r, f, targets);
    }
    const written = new Date(v.checkOutAt!.getTime() + r.int(5, 40) * 60_000);
    rows.push({
      clientId: v.clientId,
      visitId: v.id,
      templateId: t.id,
      answers,
      createdBy: v.staffId,
      createdAt: written,
      updatedBy: v.staffId,
      updatedAt: written,
      ...(draft ? {} : { submittedAt: written, submittedBy: v.staffId }),
    });
  }
  for (let i = 0; i < rows.length; i += 200) await tx.insert(individualNotes).values(rows.slice(i, i + 200));
  return rows.length;
}
