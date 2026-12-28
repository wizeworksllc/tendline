// TASK-03, CRISIS-04: the worker's part of tasks, run in one agency's scope with
// no person set, so it sees every task and call. Each step is safe to run twice.
// "Today" is the agency's: withTenant sets its time zone.
import { sql } from "drizzle-orm";
import { TASK_UNDO_MINUTES } from "@tendline/contracts";
import { auditEvents, type Tx } from "@tendline/db";

/** PLAT-03: what the worker changes is in the agency's audit log, as the system. */
async function logged(tx: Tx, action: "create" | "update", entity: "task" | "crisis_call", rows: readonly { id: string; client_id: string | null }[], detail: Record<string, unknown>): Promise<void> {
  if (!rows.length) return;
  await tx.insert(auditEvents).values(rows.map((r) => ({ actorType: "system" as const, actorId: null, action, entity, entityId: r.id, clientId: r.client_id, detail })));
}

/**
 * CRISIS-04: a crisis call's follow-up task and the call agree. A call with a
 * follow-up task has one; a task done marks its call done, and a call marked
 * done marks its task done. The API does both at once when the person can see
 * both; this catches the rest (a follow-up someone else holds, a call logged
 * before tasks existed), once the task can no longer be undone. Returns how
 * many rows changed.
 */
export async function settleCrisisTasks(tx: Tx): Promise<number> {
  const made = await tx.execute<{ id: string; client_id: string | null }>(sql`
    insert into app.tasks (due_on, assignee_id, client_id, crisis_call_id, notes, done_at, created_at, created_by)
    select (k.received_at at time zone current_setting('TimeZone'))::date + 1, k.follow_up_staff_id, k.client_id, k.id,
           k.follow_up_note, k.follow_up_done_at, k.created_at, k.created_by
      from app.crisis_calls k
     where k.follow_up = 'task' and not exists (select 1 from app.tasks t where t.crisis_call_id = k.id)
    on conflict (tenant_id, crisis_call_id) do nothing
    returning id, client_id`);
  const tasksDone = await tx.execute<{ id: string; client_id: string | null }>(sql`
    update app.tasks t set done_at = k.follow_up_done_at
      from app.crisis_calls k
     where k.id = t.crisis_call_id and t.done_at is null and k.follow_up_done_at is not null
    returning t.id, t.client_id`);
  const callsDone = await tx.execute<{ id: string; client_id: string | null }>(sql`
    update app.crisis_calls k set follow_up_done_at = t.done_at
      from app.tasks t
     where t.crisis_call_id = k.id and k.follow_up_done_at is null and t.done_at < now() - make_interval(mins => ${TASK_UNDO_MINUTES})
    returning k.id, k.client_id`);
  await logged(tx, "create", "task", made, { followUp: "made" });
  await logged(tx, "update", "task", tasksDone, { followUp: "done" });
  await logged(tx, "update", "crisis_call", callsDone, { followUp: "done" });
  return made.length + tasksDone.length + callsDone.length;
}

/**
 * TASK-03: an open task past its due day tells the assignee's supervisor once:
 * their supervisor while active, else every active Owner (never the assignee
 * themselves). The notice holds the task's ID only. escalated_at marks it told;
 * a new due day clears it (the API), so a task moved and missed again tells again.
 */
export async function escalateOverdueTasks(tx: Tx): Promise<number> {
  const told = await tx.execute<{ id: string }>(sql`
    insert into app.notifications (staff_id, kind, entity_id, dedupe_key)
    select p.id, 'task_overdue', t.id, 'task_overdue:' || t.id || ':' || t.due_on
      from app.tasks t
      join app.staff a on a.id = t.assignee_id
      left join app.staff sup on sup.id = a.supervisor_id and sup.active and sup.id <> a.id
      cross join lateral (
        select sup.id where sup.id is not null
        union
        select o.id from app.staff o
         where sup.id is null and o.active and o.roles && '{owner}'::text[] and o.id <> a.id
      ) p(id)
     where t.done_at is null and t.escalated_at is null and t.due_on < current_date
    on conflict (tenant_id, staff_id, dedupe_key) do nothing
    returning id`);
  const late = await tx.execute<{ id: string; client_id: string | null }>(sql`
    update app.tasks set escalated_at = now() where done_at is null and escalated_at is null and due_on < current_date returning id, client_id`);
  await logged(tx, "update", "task", late, { overdue: true });
  return told.length;
}
