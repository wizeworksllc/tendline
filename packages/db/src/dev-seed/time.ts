// TIME-01 to TIME-03 (D-70): made-up time outside visits for the last three
// weeks: report writing in the evening, planning early, a meeting now and then.
// Most is approved, some waits, one is sent back. Synthetic only.
import { eq, sql } from "drizzle-orm";
import { DEFAULT_TIME_EARNING_CODES, DEFAULT_TIME_KINDS, type DefaultTimeKind } from "@tendline/contracts";
import type { Tx } from "../client.ts";
import { staff, timeEntries, timeKinds, visits } from "../schema.ts";
import { random } from "./random.ts";

/** Outside the seeded visit day (07:30 to 19:00), so nothing overlaps a visit. */
const SLOTS: Array<{ kind: DefaultTimeKind; start: string; end: string; note: string | null }> = [
  { kind: "report_writing", start: "19:15", end: "20:30", note: "Quarterly progress report" },
  { kind: "program_planning", start: "06:30", end: "07:15", note: "Next month's goals" },
  { kind: "meeting", start: "06:45", end: "07:15", note: "Team check-in" },
  { kind: "admin", start: "19:30", end: "20:00", note: null },
  { kind: "training", start: "19:15", end: "21:15", note: "Online module" },
];
const SENT_BACK = "Split the report writing from the meeting, please.";

/** Kinds once (the API adds the same on first use), then a few entries a person. Once: skipped when any entries exist. */
export async function seedTime(tx: Tx, slug: string): Promise<number> {
  const [any] = await tx.select({ id: timeEntries.id }).from(timeEntries).limit(1);
  if (any) return 0;
  await tx
    .insert(timeKinds)
    .values(DEFAULT_TIME_KINDS.map((code, sort) => ({ code, earningCode: DEFAULT_TIME_EARNING_CODES[code], sort })))
    .onConflictDoNothing();
  const kinds = new Map((await tx.select({ id: timeKinds.id, code: timeKinds.code }).from(timeKinds)).map((k) => [k.code, k.id]));
  const r = random(`${slug}:time`);
  const people = (await tx.select({ id: staff.id, roles: staff.roles, supervisorId: staff.supervisorId }).from(staff).where(eq(staff.active, true))).filter(
    (s) => s.roles.includes("consultant") || s.roles.includes("bcba"),
  );
  const approver = (await tx.select({ id: staff.id, roles: staff.roles }).from(staff).where(eq(staff.active, true))).find((s) => s.roles.includes("operations") || s.roles.includes("owner"));
  let made = 0;
  let sentBack = false;
  for (const p of people) {
    const decider = p.supervisorId ?? approver?.id ?? null;
    // A report or a plan is for one of the clients the person visits.
    const theirs = (await tx.selectDistinct({ id: visits.clientId }).from(visits).where(eq(visits.staffId, p.id)).limit(5)).map((v) => v.id);
    const days = new Set<number>();
    const count = r.int(2, 5);
    while (days.size < count) days.add(r.int(1, 21));
    for (const back of days) {
      const slot = r.pick(SLOTS);
      // The last week waits for approval; older time is approved, and one entry is sent back.
      const status = !decider || back <= 4 ? "submitted" : !sentBack && back <= 10 ? "sent_back" : "approved";
      if (status === "sent_back") sentBack = true;
      const day = sql`(now() at time zone current_setting('TimeZone'))::date - ${back}::int`;
      await tx.insert(timeEntries).values({
        staffId: p.id,
        kindId: kinds.get(slot.kind)!,
        clientId: (slot.kind === "report_writing" || slot.kind === "program_planning") && theirs.length ? r.pick(theirs) : null,
        startsAt: sql`(${day} + ${slot.start}::time)::timestamptz`,
        endsAt: sql`(${day} + ${slot.end}::time)::timestamptz`,
        note: slot.note,
        status,
        decidedBy: status === "submitted" ? null : decider,
        decidedAt: status === "submitted" ? null : sql`(${day} + 1 + time '09:00')::timestamptz`,
        decisionNote: status === "sent_back" ? SENT_BACK : null,
      });
      made += 1;
    }
  }
  return made;
}
