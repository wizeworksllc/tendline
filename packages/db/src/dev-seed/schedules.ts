// SCHED-01, SCHED-03, SCHED-04: made-up hours for the people who visit, times
// for some clients, and one repeating booking built from visits already seeded.
// Synthetic only: nothing here is a real person's week.
import { and, eq, gt, inArray, isNull, sql } from "drizzle-orm";
import type { Tx } from "../client.ts";
import { clientAvailability, clients, staff, staffAvailability, visitSeries, visits } from "../schema.ts";
import { random } from "./random.ts";
import { DAY_CLOSES, DAY_OPENS } from "./visits.ts";

/** Hours for each person who visits; times for one client in three; one series. Once: skipped when any hours exist. */
export async function seedSchedules(tx: Tx, slug: string): Promise<number> {
  const existing = await tx.select({ id: staffAvailability.id }).from(staffAvailability).limit(1);
  if (existing.length) return 0;
  const r = random(`${slug}:schedules`);
  let made = 0;

  // SCHED-03: most work the whole seeded day Monday to Friday; some keep a weekday free or start late.
  const people = (await tx.select({ id: staff.id, roles: staff.roles }).from(staff).where(eq(staff.active, true))).filter((s) => s.roles.includes("consultant"));
  for (const p of people) {
    const off = r.next() < 0.3 ? r.int(1, 5) : null;
    const starts = r.next() < 0.2 ? "12:00" : DAY_OPENS;
    const rows = [1, 2, 3, 4, 5].filter((d) => d !== off).map((weekday) => ({ staffId: p.id, weekday, starts, ends: DAY_CLOSES }));
    if (r.next() < 0.25) rows.push({ staffId: p.id, weekday: 6, starts: "09:00", ends: "13:00" });
    await tx.insert(staffAvailability).values(rows);
    made += rows.length;
  }

  // SCHED-04: one active client in three has afternoons that suit, and some a time to avoid.
  const active = await tx.select({ id: clients.id }).from(clients).where(eq(clients.status, "active"));
  for (const c of active) {
    if (r.next() > 0.33) continue;
    const rows: Array<{ clientId: string; kind: "suits" | "avoid"; weekday: number; starts: string; ends: string }> = [1, 2, 3, 4, 5].map((weekday) => ({
      clientId: c.id,
      kind: "suits",
      weekday,
      starts: r.pick(["13:00", "14:00", "15:00"]),
      ends: DAY_CLOSES,
    }));
    if (r.next() < 0.5) rows.push({ clientId: c.id, kind: "avoid", weekday: r.int(1, 5), starts: "16:00", ends: "17:00" });
    await tx.insert(clientAvailability).values(rows);
    made += rows.length;
  }

  // SCHED-01: the longest run of future visits for one authorization, one person and one time becomes a series.
  const [run] = await tx.execute<{ authorization_id: string; staff_id: string; client_id: string; starts: string; ends: string; ids: string[]; days: string[] }>(sql`
    select v.authorization_id, v.staff_id, v.client_id,
           to_char(v.scheduled_start, 'HH24:MI') as starts, to_char(v.scheduled_end, 'HH24:MI') as ends,
           array_agg(v.id order by v.scheduled_start) as ids,
           array_agg(v.scheduled_start::date::text order by v.scheduled_start) as days
      from app.visits v
     where v.status = 'scheduled' and v.series_id is null and v.scheduled_start > now()
     group by 1, 2, 3, 4, 5
    having count(*) >= 3
     order by count(*) desc, 1
     limit 1`);
  if (run) {
    const weekdays = [...new Set(run.days.map((d) => ((new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7) + 1))].sort();
    const [series] = await tx
      .insert(visitSeries)
      .values({
        clientId: run.client_id,
        authorizationId: run.authorization_id,
        staffId: run.staff_id,
        weekdays,
        everyWeeks: 1,
        firstDay: run.days[0]!,
        untilDay: run.days.at(-1)!,
        startTime: run.starts,
        endTime: run.ends,
      })
      .returning({ id: visitSeries.id });
    const linked = await tx
      .update(visits)
      .set({ seriesId: series!.id })
      .where(and(inArray(visits.id, run.ids), isNull(visits.seriesId), gt(visits.scheduledStart, new Date())))
      .returning({ id: visits.id });
    made += linked.length;
  }
  return made;
}
