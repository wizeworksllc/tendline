// The worker's part of tasks (TASK-03) and crisis follow-ups (CRISIS-04). Synthetic people only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import { escalateOverdueTasks, settleCrisisTasks } from "../src/tasks.ts";

let t: TestDatabase;
let tenantId: string;
const ids: Record<string, string> = {};
const inAgency = <T>(fn: Parameters<typeof withTenant<T>>[2]) => withTenant(t.app.db, { tenantId }, fn);
const one = async (q: ReturnType<typeof sql>) => (await inAgency((tx) => tx.execute<{ id: string }>(q)))[0]!.id;

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({
    ownerUrl: t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner"),
    tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)),
    withLocalDomains: true,
  });
  tenantId = (await resolveTenant(t.app.db, "app.demo.localhost"))!.tenantId;
  ids.owner = await one(sql`insert into app.staff (name, email, roles, title) values ('Owen Owner', 'owen@demo.example.test', '{owner}', 'Owner') returning id`);
  ids.boss = await one(sql`insert into app.staff (name, email, roles, title) values ('Bea Bcba', 'bea@demo.example.test', '{bcba}', 'BCBA') returning id`);
  ids.ana = await one(sql`insert into app.staff (name, email, roles, title, supervisor_id) values ('Ana Field', 'ana@demo.example.test', '{consultant}', 'Consultant', ${ids.boss}) returning id`);
  ids.ben = await one(sql`insert into app.staff (name, email, roles, title) values ('Ben Field', 'ben@demo.example.test', '{consultant}', 'Consultant') returning id`);
  const rc = await one(sql`select id from app.regional_centers limit 1`);
  ids.client = await one(sql`insert into app.clients (first_name, last_name, dob, regional_center_id) values ('Nadia', 'Quill', '2015-01-01', ${rc}) returning id`);
});
afterAll(async () => {
  await t?.drop();
});

const noticesFor = (staffId: string) =>
  inAgency((tx) => tx.execute<{ kind: string; entity_id: string }>(sql`select kind, entity_id from app.notifications where staff_id = ${staffId} and kind = 'task_overdue'`));

describe("worker tasks (TASK-03, CRISIS-04)", () => {
  it("TASK-03 tells the supervisor once about an overdue task, else the Owner, and again only for a new due day", async () => {
    const late = await one(sql`insert into app.tasks (title, due_on, assignee_id) values ('Late', current_date - 1, ${ids.ana}) returning id`);
    const unsupervised = await one(sql`insert into app.tasks (title, due_on, assignee_id) values ('Late too', current_date - 3, ${ids.ben}) returning id`);
    await one(sql`insert into app.tasks (title, due_on, assignee_id) values ('Today', current_date, ${ids.ana}) returning id`);
    await one(sql`insert into app.tasks (title, due_on, assignee_id, done_at, done_by) values ('Done', current_date - 5, ${ids.ana}, now(), ${ids.ana}) returning id`);

    expect(await inAgency((tx) => escalateOverdueTasks(tx))).toBe(2);
    expect(await noticesFor(ids.boss!)).toEqual([{ kind: "task_overdue", entity_id: late }]);
    expect(await noticesFor(ids.owner!)).toEqual([{ kind: "task_overdue", entity_id: unsupervised }]);
    expect(await noticesFor(ids.ana!)).toEqual([]);
    // A second pass tells nobody again.
    expect(await inAgency((tx) => escalateOverdueTasks(tx))).toBe(0);

    // Moved to a new day and missed again: told again (the API clears escalated_at with the new day).
    await inAgency((tx) => tx.execute(sql`update app.tasks set due_on = current_date - 2, escalated_at = null where id = ${late}`));
    expect(await inAgency((tx) => escalateOverdueTasks(tx))).toBe(1);
    expect(await noticesFor(ids.boss!)).toHaveLength(2);
  });

  it("CRISIS-04 gives an older call its follow-up task, and keeps the call and the task done together", async () => {
    const call = (note: string, done: boolean) =>
      one(sql`insert into app.crisis_calls (client_id, taken_by, received_at, caller, situation, outcome, follow_up, follow_up_staff_id, follow_up_note, follow_up_done_at)
        values (${ids.client}, ${ids.owner}, now() - interval '2 hours', 'Mother', 'Upset', 'calmed', 'task', ${ids.ben}, ${note}, ${done ? sql`now()` : sql`null`}) returning id`);
    const open = await call("Visit", false);
    const doneCall = await call("Phone", true);
    expect(await inAgency((tx) => settleCrisisTasks(tx))).toBe(2);
    const made = await inAgency((tx) =>
      tx.execute<{ crisis_call_id: string; notes: string; done: boolean; tomorrow: boolean }>(
        sql`select crisis_call_id, notes, done_at is not null as done, due_on = (now() - interval '2 hours')::date + 1 as tomorrow from app.tasks where crisis_call_id is not null order by notes`,
      ),
    );
    expect(made).toEqual([
      { crisis_call_id: doneCall, notes: "Phone", done: true, tomorrow: true },
      { crisis_call_id: open, notes: "Visit", done: false, tomorrow: true },
    ]);
    expect(await inAgency((tx) => settleCrisisTasks(tx))).toBe(0);

    // The task done by someone the call is hidden from: the next pass marks the call done.
    // While it can still be undone, the call waits (TASK-02).
    await inAgency((tx) => tx.execute(sql`update app.tasks set done_at = now() - interval '9 minutes' where crisis_call_id = ${open}`));
    expect(await inAgency((tx) => settleCrisisTasks(tx))).toBe(0);
    await inAgency((tx) => tx.execute(sql`update app.tasks set done_at = null where crisis_call_id = ${open}`));
    await inAgency((tx) => tx.execute(sql`update app.tasks set done_at = now() - interval '11 minutes' where crisis_call_id = ${open}`));
    expect(await inAgency((tx) => settleCrisisTasks(tx))).toBe(1);
    const [k] = await inAgency((tx) => tx.execute<{ done: boolean }>(sql`select follow_up_done_at is not null as done from app.crisis_calls where id = ${open}`));
    expect(k!.done).toBe(true);
    // PLAT-03 (D-165): what the worker changed is in the audit log, as the system.
    const log = await inAgency((tx) =>
      tx.execute<{ action: string; entity: string; n: number }>(
        sql`select action, entity, count(*)::int as n from app.audit_events where actor_type = 'system' and client_id = ${ids.client} and detail ? 'followUp' group by 1, 2 order by 1, 2`,
      ),
    );
    expect([...log]).toEqual([
      { action: "create", entity: "task", n: 2 },
      { action: "update", entity: "crisis_call", n: 1 },
    ]);
  });
});
