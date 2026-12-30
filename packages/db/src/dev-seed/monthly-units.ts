// D-177: dev authorizations seeded before units were for each month hold the
// total for their dates. On every run this puts them right, so dev shows the
// month's units without a wipe. Synthetic data only.
import { sql } from "drizzle-orm";
import type { Tx } from "../client.ts";
import { random } from "./random.ts";

/** The most units a month the seed gives, by unit (seed.ts): an older seed's totals were all above it. */
const MOST_A_MONTH: Record<string, number> = { hour: 20, "15min": 88 };

/**
 * Sets the units a month of each old synthetic authorization on a Regional
 * Center that writes units for each month: near its usual month's booked
 * units, so some months are short and some over. Returns how many changed;
 * 0 once all are monthly.
 */
export async function repairMonthlyUnits(tx: Tx, slug: string): Promise<number> {
  const rows = await tx.execute<{ id: string; unit: string; units: number; approved: number; months: number[] | null }>(sql`
    select a.id, s.unit, a.units_authorized::float8 as units, a.units_approved::float8 as approved,
      (select array_agg(m.units order by m.units) from (
        select sum(coalesce(v.units, extract(epoch from (v.scheduled_end - v.scheduled_start)) / case s.unit when '15min' then 900 else 3600 end))::float8 as units
        from app.visits v where v.authorization_id = a.id and v.status not in ('cancelled', 'missed')
        group by to_char(v.scheduled_start, 'YYYY-MM')) m) as months
    from app.authorizations a
    join app.vendor_services s on s.id = a.vendor_service_id
    join app.regional_centers r on r.id = s.regional_center_id
    where r.units_period = 'month' and s.unit in ('hour', '15min')
    order by a.id`);
  let changed = 0;
  for (const a of rows) {
    const r = random(`${slug}:monthly-units:${a.id}`);
    const usual = a.months?.length ? a.months[Math.floor(a.months.length / 2)]! : 0;
    if (a.units <= MOST_A_MONTH[a.unit]!) continue;
    // Near the usual month, so some months are short and some over; with no visits, the six months' total by 6.
    const units = usual > 0 ? Math.max(1, Math.ceil(usual * (0.95 + r.next() * 0.35))) : Math.ceil(a.units / 6);
    if (units === a.units) continue;
    // Terms are append-only (migration 0004). This is synthetic dev data an older seed wrote wrong, so the
    // rule is off for this one update, inside this transaction, and back on before it ends.
    await tx.execute(sql`alter table app.authorizations disable trigger authorizations_protect`);
    // D-178: the approved units keep their share of the units authorized.
    const approved = Math.max(1, Math.min(units, Math.round((units * a.approved) / a.units)));
    await tx.execute(sql`update app.authorizations set units_authorized = ${units}, units_approved = ${approved} where id = ${a.id}`);
    await tx.execute(sql`alter table app.authorizations enable trigger authorizations_protect`);
    changed += 1;
  }
  return changed;
}
