// Local development only: a synthetic on-call roster around today and
// synthetic crisis calls for clients with a final crisis plan. One shift next
// week is left empty, so the roster shows a gap to fill.
import { and, eq, inArray, sql } from "drizzle-orm";
import type { CrisisConcern, CrisisOutcome, FollowUpKind, PlanSectionTemplate } from "@tendline/contracts";
import type { Tx } from "../client.ts";
import { clients, crisisCalls, onCallShifts, plans, staff } from "../schema.ts";
import { random } from "./random.ts";

const CALLERS = ["Mother", "Father", "Grandmother", "Aunt", "Foster parent", "Group home staff", "Day program staff", "Older brother"];
/** What happened, with the kinds a consultant would tick for it (CRISIS-02). */
const SITUATIONS: [string, CrisisConcern[]][] = [
  ["Refused bedtime and threw items in the bedroom. No injuries.", ["property"]],
  ["Left the house after a schedule change. Found at a neighbor's within 20 minutes.", ["elopement"]],
  ["Loud and pacing in the living room. Caller asked whether to call the police.", ["other"]],
  ["Hitting the wall after a video game was turned off. Siblings moved to another room.", ["property", "self_harm"]],
  ["Would not get out of the car at the day program. Screaming and kicking the seat.", ["property"]],
  ["Upset after a visitor arrived without warning. Hiding under the table and crying.", ["other"]],
  ["Grabbed a staff member's arm during dinner. Let go when asked. No marks.", ["harm_others"]],
  ["Repeating the same question for an hour and getting louder. Not sleeping.", ["other"]],
];
const ACTIONS = [
  "Talked the caller through plan steps 1 to 3. Stayed on the line until calm.",
  "Coached the caller to give space and offer two choices.",
  "Asked the caller to clear the room and stay near the door. Checked back in 10 minutes.",
  "Reviewed when to call 911 with the caller. Not needed.",
  "Walked the caller through the return-to-routine step.",
];
const OUTCOMES: [CrisisOutcome, number][] = [
  ["calmed", 5],
  ["coached", 4],
  ["returned", 1],
  ["emergency", 0.4],
  ["other", 0.6],
];
const FOLLOW_UPS: [FollowUpKind, number][] = [
  ["none", 4.5],
  ["visit", 3],
  ["task", 2.5],
];
const TASKS = ["Call the family in the morning to check in", "Review the plan with the BCBA this week", "Send the family a copy of the H.E.L.P. card", ""];

/** A local day and clock, offset in days from today, as a timestamptz in the agency's time zone. */
const at = (days: number, clock: string) => sql`((current_date + ${days}::int)::timestamp + ${clock}::time)::timestamptz`;

export async function seedCrisis(tx: Tx, slug: string): Promise<{ shifts: number; calls: number }> {
  const existing = await tx.select({ id: onCallShifts.id }).from(onCallShifts).limit(1);
  if (existing.length) return { shifts: 0, calls: 0 };
  const r = random(`${slug}:crisis`);
  const pool = (await tx.select({ id: staff.id, roles: staff.roles }).from(staff).where(eq(staff.active, true)))
    .filter((s) => s.roles.includes("consultant") || s.roles.includes("bcba"))
    .slice(0, 5);
  if (!pool.length) return { shifts: 0, calls: 0 };

  // Monday 8 AM to Tuesday 8 AM, and so on; Friday 8 AM to Monday 8 AM. Three weeks back, three ahead.
  const [w] = await tx.execute<{ offset: number }>(sql`select (date_trunc('week', current_date)::date - current_date)::int as offset`);
  const monday = w!.offset;
  let shifts = 0;
  let turn = 0;
  for (let week = -3; week <= 3; week++) {
    const base = monday + week * 7;
    const spans: Array<[number, number]> = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 7]];
    for (const [i, [from, to]] of spans.entries()) {
      turn += 1;
      // Next week's Thursday is left for someone to fill.
      if (week === 1 && i === 3) continue;
      await tx.insert(onCallShifts).values({ staffId: pool[turn % pool.length]!.id, startsAt: at(base + from, "08:00"), endsAt: at(base + to, "08:00") });
      shifts += 1;
    }
  }

  const finals = await tx.select({ clientId: plans.clientId, sections: plans.sections }).from(plans).where(eq(plans.status, "final"));
  const ids = [...new Set(finals.filter((p) => (p.sections as PlanSectionTemplate[]).some((s) => s.onCard)).map((p) => p.clientId))];
  const people = ids.length ? await tx.select({ id: clients.id }).from(clients).where(and(inArray(clients.id, ids), eq(clients.status, "active"))) : [];
  let calls = 0;
  for (const c of people) {
    const count = r.weighted<number>([[0, 3], [1, 4], [2, 2], [3, 1]]);
    for (let n = 0; n < count; n++) {
      const daysAgo = r.int(0, 40);
      // Most calls come in the evening or at night.
      const hour = r.weighted<number>([[r.int(17, 23), 6], [r.int(0, 5), 3], [r.int(8, 16), 2]]);
      const clock = `${String(hour).padStart(2, "0")}:${String(r.int(0, 59)).padStart(2, "0")}`;
      const received = at(-daysAgo, clock);
      const [past] = await tx.execute<{ past: boolean }>(sql`select ${received} < now() as past`);
      if (!past!.past) continue;
      const followUp = r.weighted(FOLLOW_UPS);
      const doer = pool[r.int(0, pool.length - 1)]!.id;
      const [{ taker } = { taker: null }] = await tx.execute<{ taker: string | null }>(
        sql`select staff_id as taker from app.on_call_shifts where starts_at <= ${received} and ends_at > ${received} limit 1`,
      );
      // Drawn in the same order as before CRISIS-02 added the kinds, so the rest of the seed stays the same.
      const minutes = r.int(4, 35);
      const caller = r.pick(CALLERS);
      const [situation, concerns] = r.pick(SITUATIONS);
      await tx.insert(crisisCalls).values({
        clientId: c.id,
        takenBy: taker ?? pool[0]!.id,
        receivedAt: received,
        minutes,
        caller,
        concerns,
        situation,
        actions: r.pick(ACTIONS),
        outcome: r.weighted(OUTCOMES),
        followUp,
        followUpStaffId: followUp === "none" ? null : doer,
        followUpNote: followUp === "task" ? r.pick(TASKS) : "",
        // Older follow-ups are mostly done; the last few days' are still open.
        followUpDoneAt: followUp !== "none" && daysAgo > 3 && r.next() < 0.85 ? at(-daysAgo + 1, "10:00") : null,
      });
      calls += 1;
    }
  }
  return { shifts, calls };
}
