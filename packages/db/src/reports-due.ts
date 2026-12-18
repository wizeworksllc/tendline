// RPT-02 (D-69): due reports are met by final plans. Shared by the API, when a
// plan is made final, and the worker, which settles what the portal finished.
import { sql } from "drizzle-orm";
import type { Tx } from "./client.ts";

/**
 * RPT-02: marks a due report met by the first plan of its kind made final since
 * the report opened, and makes the next one for a repeating schedule. Each plan
 * meets one report at most. Safe to run twice. A portal session sees none of
 * these rows (0130), so a plan the family signed last is settled by the worker.
 */
export async function settleReportsDue(tx: Tx, clientId?: string): Promise<number> {
  const one = clientId ? sql`and d.client_id = ${clientId}` : sql``;
  let total = 0;
  // Each pass meets the earliest open report of each schedule; a second final plan meets the next one.
  for (let pass = 0; pass < 6; pass++) {
    const met = await tx.execute<{ id: string }>(sql`
      with candidate as (
        select distinct on (d.deadline_id) d.id, p.id as plan_id, p.final_at
        from app.reports_due d
        join app.report_deadlines s on s.id = d.deadline_id and s.ended_at is null
        join app.plan_templates t on t.id = s.template_id
        join app.plans p on p.client_id = d.client_id and p.type = t.type and p.status in ('final', 'superseded') and p.final_at >= d.opened_at
        where d.met_at is null ${one}
          and not exists (select 1 from app.reports_due u where u.met_plan_id = p.id)
          and not exists (select 1 from app.reports_due e where e.deadline_id = d.deadline_id and e.met_at is null and e.due_on < d.due_on)
        order by d.deadline_id, p.final_at
      )
      update app.reports_due d set met_plan_id = candidate.plan_id, met_at = candidate.final_at
      from candidate where d.id = candidate.id
      returning d.id`);
    await tx.execute(sql`
      insert into app.reports_due (deadline_id, client_id, due_on, opened_at)
      select s.id, s.client_id, (d.due_on + make_interval(months => s.every_months))::date, d.met_at
      from app.reports_due d
      join app.report_deadlines s on s.id = d.deadline_id and s.ended_at is null and s.every_months is not null
      where d.met_at is not null ${one}
        and not exists (select 1 from app.reports_due later where later.deadline_id = d.deadline_id and later.due_on > d.due_on)
      on conflict (tenant_id, deadline_id, due_on) do nothing`);
    if (!met.length) break;
    total += met.length;
  }
  return total;
}
