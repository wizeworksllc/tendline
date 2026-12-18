// Local development only: synthetic tasks (TASK-01 to TASK-04). Every active
// staff member gets a few, given by an Owner, Operations or their BCBA: some
// late, some due today, some later, some done, a few that repeat, some about a
// client they visit. Crisis calls with a task follow-up get their task, as the
// worker would make it.
import { and, eq, isNull, sql } from "drizzle-orm";
import type { TaskRepeat } from "@tendline/contracts";
import type { Tx } from "../client.ts";
import { staff, tasks, visits } from "../schema.ts";
import { random } from "./random.ts";

/** Office work, client work and paperwork, with how they repeat. */
const OFFICE: [string, string, TaskRepeat][] = [
  ["Renew CPR card", "Upload the new card to your staff record when you have it.", "none"],
  ["Finish the mandated reporter course", "", "none"],
  ["Send mileage for the last two weeks", "", "weekly"],
  ["Sign the updated handbook page", "It is in Library under Policies.", "none"],
  ["Check the shared calendar for next week", "", "weekly"],
  ["Return the office laptop charger", "", "none"],
];
const ABOUT_CLIENT: [string, string, TaskRepeat][] = [
  ["Call the family to confirm the new visit time", "They asked for mornings after school lets out.", "none"],
  ["Bring the visual schedule to the next visit", "", "none"],
  ["Update the data sheet for the new target", "", "none"],
  ["Ask the day program for the behavior log", "", "monthly"],
  ["Check in with the group home after the move", "", "none"],
  ["Collect the signed consent form", "", "none"],
];
const DONE_NOTES = ["", "", "Done. The family said thank you.", "Left a voicemail, then they called back.", "Sent on Friday."];

export async function seedTasks(tx: Tx, slug: string): Promise<number> {
  const existing = await tx.select({ id: tasks.id }).from(tasks).where(isNull(tasks.crisisCallId)).limit(1);
  if (existing.length) return 0;
  const r = random(`${slug}:tasks`);
  const people = await tx.select({ id: staff.id, roles: staff.roles, supervisorId: staff.supervisorId }).from(staff).where(eq(staff.active, true));
  const office = people.filter((p) => p.roles.includes("owner") || p.roles.includes("operations"));
  if (!office.length) return 0;

  // CRISIS-04: the follow-up task of each crisis call that asked for one, due the day after the call.
  await tx.execute(sql`
    INSERT INTO app.tasks (tenant_id, due_on, assignee_id, client_id, crisis_call_id, notes, done_at, created_at, created_by)
    SELECT k.tenant_id, (k.received_at AT TIME ZONE platform.tenant_time_zone(k.tenant_id))::date + 1, k.follow_up_staff_id, k.client_id, k.id,
           k.follow_up_note, k.follow_up_done_at, k.created_at, k.created_by
      FROM app.crisis_calls k
     WHERE k.follow_up = 'task' AND k.follow_up_staff_id IS NOT NULL
    ON CONFLICT DO NOTHING`);

  let made = 0;
  for (const p of people) {
    const theirs = await tx
      .selectDistinct({ clientId: visits.clientId })
      .from(visits)
      .where(and(eq(visits.staffId, p.id), sql`${visits.scheduledStart} > now() - interval '30 days'`))
      .limit(6);
    const givers = [...office.filter((o) => o.id !== p.id), ...people.filter((s) => s.id === p.supervisorId)];
    const count = r.int(3, 6);
    for (let n = 0; n < count; n++) {
      const aboutClient = theirs.length > 0 && r.next() < 0.55;
      const [title, notes, repeat] = r.pick(aboutClient ? ABOUT_CLIENT : OFFICE);
      // Spread from three weeks back to two weeks ahead; older ones are mostly done.
      const days = r.weighted<number>([[r.int(-20, -4), 3], [r.int(-3, -1), 2], [0, 2], [r.int(1, 2), 2], [r.int(3, 14), 4]]);
      // A repeating task stays open here: finishing one would make the next, which the API does.
      const done = repeat === "none" && (days < -3 ? r.next() < 0.7 : days < 0 ? r.next() < 0.2 : false);
      const giver = givers.length && r.next() < 0.8 ? r.pick(givers).id : p.id;
      await tx.insert(tasks).values({
        title,
        notes,
        dueOn: sql`current_date + ${days}::int`,
        assigneeId: p.id,
        clientId: aboutClient ? r.pick(theirs).clientId : null,
        repeat,
        createdBy: giver,
        createdAt: sql`now() - make_interval(days => ${Math.max(1, 3 - days)}::int)`,
        doneAt: done ? sql`(current_date + ${days}::int)::timestamp + time '15:30'` : null,
        doneBy: done ? p.id : null,
        doneNote: done ? r.pick(DONE_NOTES) : "",
      });
      made += 1;
    }
  }
  return made;
}
