// Local development only: synthetic incidents and corrective actions (QA-01
// to QA-04). Consultants report what happened at visits over the last few
// months: most are reviewed by the office or their BCBA, a few wait, and some
// have corrective actions, one of them late.
import { and, eq, sql } from "drizzle-orm";
import type { IncidentKindCode } from "@tendline/contracts";
import type { Tx } from "../client.ts";
import { incidentKinds, incidents, incidentStaff, staff, tasks, visits } from "../schema.ts";
import { random } from "./random.ts";

const KINDS: IncidentKindCode[] = ["injury", "restraint", "police", "hospital", "property_damage", "medication", "complaint", "other"];

/** What happened, where, any injuries, what was done, and (sometimes) what must change. */
const STORIES: { kind: IncidentKindCode; place: string; what: string; injuries: string; done: string; action: string | null }[] = [
  { kind: "injury", place: "Client's home, back porch", what: "Client ran down the porch steps when the visit started and fell on the last step.", injuries: "Scraped left knee.", done: "Cleaned and covered the scrape. Told the parent at once.", action: "Ask the family about a gate at the top of the steps" },
  { kind: "property_damage", place: "Day program, art room", what: "Client threw a chair during a transition. The chair hit the window and cracked it.", injuries: "", done: "Moved the other clients out. Waited until the client was calm, then went back to the plan's steps.", action: "Review the transition steps in the behavior plan" },
  { kind: "complaint", place: "Phone call", what: "A parent called to say the consultant arrived 40 minutes late twice this month without a call.", injuries: "", done: "Apologised and passed the call to Operations.", action: "Talk with the consultant about calling ahead" },
  { kind: "medication", place: "Group home", what: "Staff at the home said the afternoon dose was given an hour late on the day of the visit.", injuries: "", done: "Wrote it down and told the house manager.", action: null },
  { kind: "police", place: "Neighbourhood park", what: "A neighbour called the police when the client was shouting near the road. Officers spoke with the parent and left.", injuries: "", done: "Stayed with the client and the parent. Called the BCBA after.", action: "Add the park to the community outing plan" },
  { kind: "restraint", place: "Client's home, kitchen", what: "Parent held the client's arms for about a minute to stop him reaching the stove.", injuries: "Red marks on both wrists, gone within the hour.", done: "Checked the client's arms. Talked with the parent about the plan's steps for the kitchen.", action: null },
  { kind: "other", place: "School parking lot", what: "Client left the car before the consultant parked and walked toward the street.", injuries: "", done: "Caught up within a few steps. Used the plan's waiting game for the rest of the walk.", action: null },
  { kind: "hospital", place: "Client's home", what: "Client had a seizure at the end of the visit. The parent called 911 and the client was taken to the emergency room.", injuries: "None seen. The hospital sent the client home the same night.", done: "Stayed with the sibling until the other parent came home.", action: "Ask the family for the seizure plan" },
];

export async function seedIncidents(tx: Tx, slug: string): Promise<number> {
  const existing = await tx.select({ id: incidents.id }).from(incidents).limit(1);
  if (existing.length) return 0;
  const r = random(`${slug}:incidents`);
  // The defaults, as the API puts them in on its first read.
  await tx.insert(incidentKinds).values(KINDS.map((code, i) => ({ code, position: i + 1 }))).onConflictDoNothing();
  const kinds = new Map((await tx.select({ id: incidentKinds.id, code: incidentKinds.code }).from(incidentKinds)).map((k) => [k.code, k.id]));
  const people = await tx.select({ id: staff.id, roles: staff.roles, supervisorId: staff.supervisorId }).from(staff).where(eq(staff.active, true));
  const office = people.filter((p) => p.roles.includes("owner") || p.roles.includes("operations"));
  const reporters = people.filter((p) => p.roles.includes("consultant"));
  if (!office.length || !reporters.length) return 0;

  let made = 0;
  for (const [n, story] of STORIES.entries()) {
    const who = reporters[n % reporters.length]!;
    const [visit] = await tx
      .select({ clientId: visits.clientId })
      .from(visits)
      .where(and(eq(visits.staffId, who.id), sql`${visits.scheduledStart} < now()`))
      .orderBy(sql`random()`)
      .limit(1);
    const daysAgo = 4 + n * 17 + r.int(0, 6);
    // The two newest wait for review; the rest were reviewed a day or two later.
    const waits = n < 2;
    const reviewer = waits ? null : (people.find((p) => p.id === who.supervisorId) ?? office.find((o) => o.id !== who.id) ?? null);
    const [row] = await tx
      .insert(incidents)
      .values({
        occurredAt: sql`now() - make_interval(days => ${daysAgo}::int, hours => ${r.int(1, 8)}::int)`,
        place: story.place,
        kindId: kinds.get(story.kind)!,
        clientId: story.kind === "complaint" && !visit ? null : (visit?.clientId ?? null),
        whatHappened: story.what,
        injuries: story.injuries,
        actionTaken: story.done,
        reportedBy: who.id,
        reportedAt: sql`now() - make_interval(days => ${daysAgo}::int)`,
      })
      .returning({ id: incidents.id });
    // The staff who were there go in first: a reviewed incident stays as it was.
    await tx.insert(incidentStaff).values({ incidentId: row!.id, staffId: who.id });
    if (reviewer) {
      await tx
        .update(incidents)
        .set({
          reviewedAt: sql`now() - make_interval(days => ${Math.max(0, daysAgo - 2)}::int)`,
          reviewedBy: reviewer.id,
          reviewNote: r.pick(["Talked with the consultant. The plan's steps were followed.", "Family told. Nothing more needed.", "Shared with the team at the Monday meeting."]),
        })
        .where(eq(incidents.id, row!.id));
    }
    if (story.action) {
      const owner = r.pick(office);
      // The newest action is late; older ones are done.
      const late = n === 2;
      const done = !late && daysAgo > 30;
      await tx.insert(tasks).values({
        title: story.action,
        dueOn: sql`current_date + ${late ? -3 : done ? -(daysAgo - 10) : 10}::int`,
        assigneeId: r.pick([owner, who]).id,
        incidentId: row!.id,
        createdBy: owner.id,
        createdAt: sql`now() - make_interval(days => ${Math.max(0, daysAgo - 2)}::int)`,
        doneAt: done ? sql`now() - make_interval(days => ${daysAgo - 12}::int)` : null,
        doneBy: done ? owner.id : null,
        doneNote: done ? "Done and talked over with the family." : "",
      });
    }
    made += 1;
  }
  return made;
}
