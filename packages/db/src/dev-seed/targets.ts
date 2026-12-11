// Local development only: monthly hour targets (DASH-04) near what each
// consultant and BCBA really delivered in the seeded months, so the Hours
// report shows people above, near and below target. A third get a newer
// target from this month, and one person has none, to show "Set a target".
import { sql } from "drizzle-orm";
import type { Tx } from "../client.ts";
import { hourTargets, staff } from "../schema.ts";
import { random } from "./random.ts";

const roundTo5 = (n: number) => Math.max(10, Math.round(n / 5) * 5);

export async function seedTargets(tx: Tx, slug: string): Promise<number> {
  if ((await tx.select({ id: hourTargets.id }).from(hourTargets).limit(1)).length) return 0;
  const r = random(`${slug}:targets`);
  // Average hours a month over the two full months before this one.
  const people = await tx.execute<{ id: string; hours: number }>(sql`
    select s.id, coalesce(sum(extract(epoch from coalesce(v.check_out_at - v.check_in_at, v.scheduled_end - v.scheduled_start)) / 3600), 0)::float / 2 as hours
    from ${staff} s
    left join app.visits v on v.staff_id = s.id
      and v.status in ('submitted', 'approved', 'sent_back')
      and coalesce(v.check_in_at, v.scheduled_start) >= (date_trunc('month', current_date) - interval '2 months')
      and coalesce(v.check_in_at, v.scheduled_start) < date_trunc('month', current_date)
    where s.active and (s.roles && array['consultant', 'bcba'])
    group by s.id
    order by min(s.name)`);
  const rows = people.slice(0, -1).flatMap((p, i) => {
    const base = roundTo5(p.hours * (0.9 + r.next() * 0.35));
    const first = { staffId: p.id, startsOn: sql`(date_trunc('month', current_date) - interval '5 months')::date`, hours: base };
    return i % 3 === 0 ? [first, { staffId: p.id, startsOn: sql`date_trunc('month', current_date)::date`, hours: base + 10 }] : [first];
  });
  if (!rows.length) return 0;
  await tx.insert(hourTargets).values(rows);
  return rows.length;
}
