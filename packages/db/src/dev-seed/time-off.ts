// PTO-01 to PTO-04 (D-74): made-up time off. Some people have days approved
// ahead, some wait for a decision, one asked for an afternoon, one was
// declined and one was sick last week. Synthetic only.
import { eq, sql } from "drizzle-orm";
import { DEFAULT_TIME_OFF_KINDS, DEFAULT_TIME_OFF_PAY, type DefaultTimeOffKind } from "@tendline/contracts";
import type { Tx } from "../client.ts";
import { staff, timeOff, timeOffKinds } from "../schema.ts";
import { random } from "./random.ts";

const DECLINED = "Two of the team are already off that week. Could you move it a week later?";

/** Kinds once (the API adds the same on first use), then a request for most people. Once: skipped when any time off exists. */
export async function seedTimeOff(tx: Tx, slug: string): Promise<number> {
  const [any] = await tx.select({ id: timeOff.id }).from(timeOff).limit(1);
  if (any) return 0;
  await tx
    .insert(timeOffKinds)
    .values(DEFAULT_TIME_OFF_KINDS.map((code, sort) => ({ code, paid: DEFAULT_TIME_OFF_PAY[code] !== null, earningCode: DEFAULT_TIME_OFF_PAY[code], sort })))
    .onConflictDoNothing();
  const kinds = new Map((await tx.select({ id: timeOffKinds.id, code: timeOffKinds.code }).from(timeOffKinds)).map((k) => [k.code as DefaultTimeOffKind, k.id]));
  const r = random(`${slug}:time-off`);
  const everyone = await tx.select({ id: staff.id, roles: staff.roles, supervisorId: staff.supervisorId }).from(staff).where(eq(staff.active, true));
  const approver = everyone.find((s) => s.roles.includes("operations") || s.roles.includes("owner"));
  const people = everyone.filter((s) => s.roles.includes("consultant") || s.roles.includes("bcba"));
  // Today on the agency's clock, then days counted from it.
  const [row] = await tx.execute<{ day: string }>(sql`select ((now() at time zone current_setting('TimeZone'))::date)::text as day`);
  const today = row!.day;
  const plus = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
  const dow = new Date(`${today}T00:00:00Z`).getUTCDay();
  const nextMonday = plus(today, ((8 - dow) % 7) || 7);
  let made = 0;
  for (const [i, p] of people.entries()) {
    const decider = p.supervisorId ?? approver?.id ?? null;
    const first = plus(nextMonday, (r.int(1, 5) - 1) * 7 + r.int(0, 2));
    const decided = (status: "approved" | "declined", decisionNote: string | null = null) =>
      decider ? { status, decidedBy: decider, decidedAt: new Date(Date.now() - 2 * 86_400_000), decisionNote } : { status: "requested" as const };
    const plan = i % 5;
    const row: typeof timeOff.$inferInsert =
      plan === 0
        ? { staffId: p.id, kindId: kinds.get("vacation")!, firstDay: first, lastDay: plus(first, 2), note: "Family trip", ...decided("approved") }
        : plan === 1
          ? { staffId: p.id, kindId: kinds.get("vacation")!, firstDay: first, lastDay: plus(first, 1) }
          : plan === 2
            ? { staffId: p.id, kindId: kinds.get("personal")!, firstDay: first, lastDay: first, partStart: "13:00", partEnd: "17:00", note: "Appointment" }
            : plan === 3
              ? { staffId: p.id, kindId: kinds.get("vacation")!, firstDay: first, lastDay: plus(first, 4), ...decided("declined", DECLINED) }
              : { staffId: p.id, kindId: kinds.get("sick")!, firstDay: plus(today, -6), lastDay: plus(today, -6), ...decided("approved") };
    await tx.insert(timeOff).values(row);
    made += 1;
  }
  return made;
}
