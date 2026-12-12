// Local development only: synthetic plans for the synthetic clients, in every
// state the plans page shows. Final versions with older ones replaced, drafts,
// plans waiting for signatures, and crisis plans near their annual review.
// Rows go in the same order the app writes them, so the database rules that
// lock final plans hold for seed data too.
import { eq, sql } from "drizzle-orm";
import type { PlanContent, PlanType, SignerRole } from "@tendline/contracts";
import type { Tx } from "../client.ts";
import { clients, planSigners, planTemplates, plans, staff } from "../schema.ts";
import { random, type Random } from "./random.ts";

const TRIGGERS = [
  "Changes to the daily routine without warning",
  "Loud, crowded rooms, especially at meal times",
  "Being told \"no\" without another option",
  "Waiting more than a few minutes for a promised activity",
  "A favorite item being taken away or lost",
  "New people in the home",
  "Being rushed in the morning",
  "Bright lights or sudden noises",
];
const SIGNS = [
  "Pacing or walking the same short path",
  "Repeating the same question",
  "Covering ears, humming loudly",
  "Clenching fists or jaw",
  "Going quiet and refusing to answer",
  "Breathing faster, face flushed",
];
const STEPS = [
  { title: "Give space and lower your voice", do: "Step back to about 6 feet. Sit or kneel if they are seated.", say: "\"I'm here. Take your time.\"" },
  { title: "Offer two choices, both acceptable", do: "Name both choices once. Wait 10 seconds before repeating.", say: "\"Do you want the headphones or the quiet room?\"" },
  { title: "Clear the space, not the person", do: "Move others and breakable items away. Don't block the door.", say: "\"Everyone's going to the kitchen for a minute.\"" },
  { title: "Return to routine with one small step", do: "Start the next activity in the schedule, alongside them.", say: "\"Let's do the first piece together.\"" },
];
const BEHAVIORS = [
  { label: "Elopement", detail: "Leaving the supervised area without telling an adult, past the front door or gate." },
  { label: "Aggression", detail: "Hitting, kicking or pushing another person with enough force to be felt." },
  { label: "Property destruction", detail: "Throwing or breaking objects that are not toys meant for throwing." },
  { label: "Self-injury", detail: "Hitting own head or biting own hand, counted each time." },
];
const GOALS = [
  "Ask for a break with a card or words in 4 of 5 chances, by the end of the authorization",
  "Stay with the group on a community outing for 20 minutes, 3 outings in a row",
  "Follow a 3-step morning routine with one reminder, 5 days in a row",
  "Wait 2 minutes for a preferred item without aggression, in 80% of chances",
];
const STRATEGIES = [
  { title: "Preview changes", do: "Show the picture schedule before any change to the day.", say: "\"First lunch, then the park.\"" },
  { title: "Teach the break card", do: "Prompt the card at the first early sign, then honor it every time.", say: "\"Show me break.\"" },
  { title: "Praise the replacement", do: "Name the behavior right away when they ask instead of leaving.", say: "\"You asked for a break. Nice asking.\"" },
];
const GUARDIANS = ["Rosa", "Maria", "Elena", "Daniel", "Teresa", "Luis", "Grace", "Hector"];
const FACILITIES = ["Valley Oak Day Program", "Sequoia Adult Day Services", "Kings River Learning Center"];

const take = <T>(r: Random, list: readonly T[], n: number) => [...list].sort(() => r.next() - 0.5).slice(0, n);

function contentFor(type: PlanType, first: string, r: Random, revised: boolean): PlanContent {
  switch (type) {
    case "crisis":
    case "deescalation":
      return {
        background: `${first} lives at home with family and enjoys music, puzzles and walks. This plan covers what staff do when ${first} becomes upset at home or in the community.`,
        triggers: take(r, TRIGGERS, revised ? 4 : 3),
        warning_signs: take(r, SIGNS, 3),
        what_helps: ["Noise-cancelling headphones", "A walk outside with one adult", "Counting slowly to ten together"],
        deescalation: STEPS.slice(0, revised ? 4 : 3),
        when_to_call: [
          { label: "Call the crisis line", detail: `If steps 1 to 3 haven't helped within 15 minutes, or ${first} leaves the building. Any time, day or night.` },
          { label: "Call 911", detail: "If anyone is hurt or in immediate danger. Then call the crisis line." },
        ],
        contacts: [
          { label: "Guardian", detail: "Call after any crisis, the same day." },
          { label: "BCBA", detail: "Tell them within 24 hours." },
        ],
      };
    case "fbs":
      return {
        background: `${first} receives Focus Based Services at home. The team works on asking for breaks and following routines.`,
        target_behaviors: take(r, BEHAVIORS, 2),
        goals: take(r, GOALS, 2),
        strategies: STRATEGIES,
        data_collection: "Count each target behavior per visit. Note what happened just before.",
      };
    case "assessment":
      return {
        reason: `The Regional Center asked for an assessment of ${first}'s behavior at home and in the community.`,
        observations: "Observed across three visits at home and one community outing.",
        findings: ["Behavior is most likely when a routine changes without warning", "Breaks and choices reduce it quickly"],
        recommendations: ["Start Focus Based Services, 10 hours a month", "Write a crisis plan with the family"],
      };
    case "progress_report":
      return {
        summary: `Progress this month for ${first}. Attendance was steady and the family reports fewer hard mornings.`,
        goal_progress: take(r, GOALS, 2).map((g, i) => ({ label: g, detail: i ? "Not yet: 2 of 5 chances" : "Met in 4 of 5 chances" })),
        next_steps: ["Keep the break card at every visit", "Review the morning routine with the family"],
      };
  }
}

type Template = typeof planTemplates.$inferSelect;
export interface Who {
  id: string;
  firstName: string;
  lastName: string;
  bcbaId: string | null;
  bcbaName: string | null;
}

/** Days before today, as a timestamp at 10:00 local. */
const ago = (days: number) => sql`(current_date - ${days}::int + time '10:00')::timestamptz`;
const dayAgo = (days: number) => sql`(current_date - ${days}::int)`;

/** A contact who signs for the family or the facility in the portal (PORTAL-03), in place of a made-up name. */
export interface ContactSigner {
  name: string;
  contactId: string;
}

/**
 * One version, written the way the app writes it. signed: how many signers have
 * signed when the plan is "signing". guardian, facility: the contact who signs
 * in that role. Returns the new plan's id.
 */
export async function version(
  tx: Tx,
  r: Random,
  c: Who,
  t: Template,
  v: { n: number; status: "draft" | "signing" | "final"; createdDays: number; finalDays?: number; supersedes?: string; signed?: number; guardian?: ContactSigner; facility?: ContactSigner },
): Promise<string> {
  const [p] = await tx
    .insert(plans)
    .values({
      clientId: c.id,
      templateId: t.id,
      type: t.type,
      title: t.name,
      version: v.n,
      sections: t.sections,
      content: Object.fromEntries(Object.entries(contentFor(t.type, c.firstName, r, v.n > 1)).filter(([k]) => t.sections.some((s) => s.key === k))),
      supersedesId: v.supersedes ?? null,
      createdAt: ago(v.createdDays),
      updatedAt: ago(Math.max(0, v.createdDays - r.int(0, 3))),
    })
    .returning({ id: plans.id });
  const signers = t.signerRoles.flatMap((role): Array<{ role: SignerRole; name: string; staffId: string | null; contactId?: string }> => {
    if (role === "bcba") return c.bcbaId && c.bcbaName ? [{ role, name: c.bcbaName, staffId: c.bcbaId }] : [];
    if (role === "guardian") return [v.guardian ? { role, name: v.guardian.name, staffId: null, contactId: v.guardian.contactId } : { role, name: `${r.pick(GUARDIANS)} ${c.lastName}`, staffId: null }];
    if (role === "facility") return v.facility ? [{ role, name: v.facility.name, staffId: null, contactId: v.facility.contactId }] : r.next() < 0.6 ? [{ role, name: r.pick(FACILITIES), staffId: null }] : [];
    return [];
  });
  // The app refuses to send a plan with nobody to sign, so a sent plan always has someone.
  if (!signers.length && v.status !== "draft") signers.push({ role: "guardian", name: `${r.pick(GUARDIANS)} ${c.lastName}`, staffId: null });
  if (signers.length) await tx.insert(planSigners).values(signers.map((s, i) => ({ planId: p!.id, position: i + 1, ...s })));
  if (v.status === "draft") return p!.id;

  const sentDays = v.finalDays !== undefined ? v.finalDays + r.int(2, 9) : Math.max(1, v.createdDays - 2);
  await tx.update(plans).set({ status: "signing", sentAt: ago(sentDays) }).where(eq(plans.id, p!.id));
  const rows = await tx.select().from(planSigners).where(eq(planSigners.planId, p!.id));
  const signing = v.status === "final" ? rows.length : Math.min(v.signed ?? 0, rows.length - 1);
  for (const s of rows.sort((a, b) => a.position - b.position).slice(0, signing)) {
    const on = v.finalDays !== undefined ? v.finalDays + r.int(0, sentDays - v.finalDays) : r.int(0, sentDays);
    await tx
      .update(planSigners)
      .set({ signedOn: dayAgo(on), method: s.staffId ? "in_app" : "paper", recordedAt: ago(on) })
      .where(eq(planSigners.id, s.id));
  }
  if (v.status === "final") {
    await tx
      .update(plans)
      .set({
        status: "final",
        finalAt: ago(v.finalDays!),
        updatedAt: ago(v.finalDays!),
        reviewDue: t.reviewMonths ? sql`(current_date - ${v.finalDays!}::int + make_interval(months => ${t.reviewMonths}))::date` : null,
      })
      .where(eq(plans.id, p!.id));
  }
  return p!.id;
}

export async function seedPlans(tx: Tx, slug: string): Promise<number> {
  const existing = await tx.select({ id: plans.id }).from(plans).limit(1);
  if (existing.length) return 0;
  const templates = await tx.select().from(planTemplates);
  if (!templates.length) return 0;
  const r = random(`${slug}:plans`);
  const people = await tx
    .select({ id: clients.id, firstName: clients.firstName, lastName: clients.lastName, bcbaId: clients.bcbaId, bcbaName: staff.name })
    .from(clients)
    .leftJoin(staff, eq(staff.id, clients.bcbaId))
    .where(eq(clients.status, "active"));
  const of = (type: PlanType) => templates.find((t) => t.type === type);
  let made = 0;

  for (const c of people) {
    for (const t of templates) {
      const chance = { crisis: 0.6, deescalation: 0.15, fbs: 0.55, assessment: 0.2, progress_report: 0.3 }[t.type];
      if (r.next() > chance || !of(t.type)) continue;
      const roll = r.next();
      if (roll < 0.12) {
        // Being written for the first time.
        await version(tx, r, c, t, { n: 1, status: "draft", createdDays: r.int(0, 12) });
        made += 1;
      } else if (roll < 0.22) {
        await version(tx, r, c, t, { n: 1, status: "signing", createdDays: r.int(4, 20), signed: r.int(0, 2) });
        made += 1;
      } else {
        // Final. Some reach their review soon; some have an older version replaced; some are being revised.
        const reviewSoon = t.reviewMonths !== null && r.next() < 0.15;
        const finalDays = reviewSoon ? t.reviewMonths! * 30 - r.int(2, 28) : r.int(20, 300);
        let previous: string | undefined;
        let n = 1;
        if (r.next() < 0.35) {
          const old = await version(tx, r, c, t, { n: 1, status: "final", createdDays: finalDays + 200, finalDays: finalDays + 180 });
          await tx.update(plans).set({ status: "superseded" }).where(eq(plans.id, old));
          previous = old;
          n = 2;
          made += 1;
        }
        const final = await version(tx, r, c, t, { n, status: "final", createdDays: finalDays + 14, finalDays, ...(previous ? { supersedes: previous } : {}) });
        made += 1;
        if (r.next() < 0.12) {
          // A review in progress: the new draft adds a trigger and a step, so the changes show.
          await version(tx, r, c, t, { n: n + 1, status: "draft", createdDays: r.int(0, 6), supersedes: final });
          made += 1;
        }
      }
    }
  }
  return made;
}
