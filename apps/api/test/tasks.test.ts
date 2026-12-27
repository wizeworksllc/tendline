// Tasks (TASK-01 to TASK-04) and crisis call follow-ups as tasks (CRISIS-04).
// Synthetic people and clients only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import type { ClientDetail, CrisisCall, CrisisCallList, NavCounts, NotificationList, RegionalCenterSummary, StaffDetail, Task, TaskList, TaskOptions } from "@tendline/contracts";
import { createApp } from "../src/app.ts";
import { nextDue } from "../src/tasks.ts";

let t: TestDatabase;
const host = "app.demo.localhost";
const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true });
const call = (path: string, init?: RequestInit, as = host) =>
  app().request(`http://x/api/v1${path}`, { ...init, headers: { host: as, "content-type": "application/json", ...init?.headers } });
/** As a staff member, or as the office (no person: every role) when `who` is left out. */
const send = (path: string, method: string, body?: object, who?: string) =>
  call(path, { method, headers: who ? { "x-tendline-dev-staff": who } : {}, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
const get = async <T>(path: string, who?: string) => (await call(path, { headers: who ? { "x-tendline-dev-staff": who } : {} })).json() as Promise<T>;
const message = async (res: Response) => ((await res.json()) as { error: { message: string } }).error.message;

const agencyToday = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
const inDays = (n: number) => {
  const d = new Date(`${agencyToday()}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const agencyNow = () => {
  const now = new Date(Date.now() - 5 * 60_000);
  const day = now.toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
  const time = now.toLocaleTimeString("en-GB", { timeZone: "America/Los_Angeles", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  return { day, time };
};

let tenantId: string;
let clientId: string;
let owner: string;
let boss: string;
let ana: string;
let ben: string;

const person = async (name: string, roles: string[], supervisorId?: string) =>
  ((await (
    await send("/staff", "POST", { name, email: `${name.toLowerCase().replace(/ /g, ".")}@demo.example.test`, roles, title: "Staff", region: "North", ...(supervisorId ? { supervisorId } : {}) })
  ).json()) as StaffDetail).id;

const make = async (body: object, who?: string) => {
  const res = await send("/tasks", "POST", body, who);
  expect(res.status).toBe(201);
  return (await res.json()) as Task;
};

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({
    ownerUrl: t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner"),
    tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)),
    withLocalDomains: true,
  });
  tenantId = (await resolveTenant(t.app.db, host))!.tenantId;
  const center = (await get<{ items: RegionalCenterSummary[] }>("/settings/regional-centers")).items[0]!;
  clientId = ((await (await send("/clients", "POST", { firstName: "Tasha", lastName: "Fixture", dob: "2014-02-02", regionalCenterId: center.id, services: ["fbs"], uci: "7200001" })).json()) as ClientDetail).id;
  owner = await person("Olive Owner", ["owner"]);
  boss = await person("Bea Supervisor", ["bcba"]);
  ana = await person("Ana Field", ["consultant"], boss);
  ben = await person("Ben Field", ["consultant"]);
});
afterAll(async () => {
  await t?.drop();
});

describe("tasks (TASK-01 to TASK-04)", () => {
  it("TASK-01 makes a task for someone, who gets a notice that names no client and quotes nothing", async () => {
    const task = await make({ title: "Send Tasha's progress note to the coordinator", notes: "The March one", dueOn: inDays(3), assigneeId: ana, clientId }, owner);
    expect(task).toMatchObject({ state: "open", repeat: "none", assignee: { id: ana }, createdBy: { id: owner }, client: { id: clientId, named: true }, can: { edit: true, remove: true, finish: true } });

    const notices = await get<NotificationList>("/me/notifications", ana);
    const notice = notices.items.find((n) => n.kind === "task_assigned")!;
    expect(notice).toMatchObject({ href: `/tasks/${task.id}`, subject: "Olive Owner" });
    expect(JSON.stringify(notices)).not.toContain("Tasha");
    expect(JSON.stringify(notices)).not.toContain("progress note");

    // A task you give yourself tells nobody.
    await make({ title: "Read the new crisis plan", dueOn: inDays(5), assigneeId: ben }, ben);
    expect((await get<NotificationList>("/me/notifications", ben)).items.filter((n) => n.kind === "task_assigned")).toEqual([]);
  });

  it("TASK-01 needs a title, a real due date, an active person and a client the maker can see", async () => {
    expect(await message(await send("/tasks", "POST", { title: " ", dueOn: inDays(1), assigneeId: ana }))).toBe("Enter the title");
    expect(await message(await send("/tasks", "POST", { title: "Call", dueOn: "2026-02-30", assigneeId: ana }))).toBe("Due date is not a real date");
    expect(await message(await send("/tasks", "POST", { title: "Call", dueOn: inDays(1) }))).toBe("Choose who the task is for");
    expect(await message(await send("/tasks", "POST", { title: "Call", dueOn: inDays(1), assigneeId: ana, repeat: "yearly" }))).toMatch(/^Repeat must be one of/);
    // Ben is on no client's team, so he cannot name Tasha on a task.
    expect(await message(await send("/tasks", "POST", { title: "Call", dueOn: inDays(1), assigneeId: ana, clientId }, ben))).toBe("Choose the individual from the list");
    expect((await get<TaskOptions>("/tasks/options", ben)).clients).toEqual([]);
    expect((await get<TaskOptions>("/tasks/options", ben)).people.map((p) => p.id)).toContain(ana);
  });

  it("TASK-04 shows My tasks to each person and All tasks only to Owner and Operations, with filters", async () => {
    const mine = await get<TaskList>("/tasks", ana);
    expect(mine.items.every((x) => x.assignee.id === ana)).toBe(true);
    // Ana cannot open Tasha's record, so the client is hidden from her, not named.
    expect(mine.items[0]).toMatchObject({ client: null, clientHidden: true });
    // Ana does not see Ben's own task, and cannot list every task.
    expect((await get<TaskList>("/tasks?view=all", ben)).items).toBeUndefined();
    expect((await send("/tasks?view=all", "GET", undefined, ana)).status).toBe(403);
    const all = await get<TaskList>("/tasks?view=all", owner);
    expect(new Set(all.items.map((x) => x.assignee.id))).toEqual(new Set([ana, ben]));
    expect((await get<TaskList>(`/tasks?view=all&assignee=${ben}`, owner)).items.map((x) => x.assignee.id)).toEqual([ben]);
    expect((await get<TaskList>(`/tasks?view=all&client=${clientId}`, owner)).items).toHaveLength(1);
    // What Olive gave someone else.
    expect((await get<TaskList>("/tasks?view=made", owner)).items.map((x) => x.assignee.id)).toEqual([ana]);
    // Nobody else's task opens for Ben.
    expect((await send(`/tasks/${mine.items[0]!.id}`, "GET", undefined, ben)).status).toBe(404);
    // TASK-04 D-159: pages, an order, and words that come in a body and find only the reader's own.
    const paged = await get<TaskList>("/tasks?view=all&size=10&sort=-title", owner);
    expect([paged.page, paged.total]).toEqual([1, all.items.length]);
    expect(paged.items.map((x) => x.title)).toEqual([...paged.items.map((x) => x.title)].sort((a, b) => b.localeCompare(a)));
    const words = mine.items[0]!.title;
    const search = async (who: string) => (await (await send("/tasks/search", "POST", { q: words }, who)).json()) as TaskList;
    expect((await search(ana)).items.map((x) => x.id)).toContain(mine.items[0]!.id);
    expect((await search(ben)).items.map((x) => x.id)).not.toContain(mine.items[0]!.id);
  });

  it("TASK-03 shows overdue, due soon, open and done, and TASK-04 counts overdue and due today", async () => {
    await make({ title: "Late one", dueOn: inDays(-2), assigneeId: ben }, owner);
    await make({ title: "Today's", dueOn: inDays(0), assigneeId: ben }, owner);
    await make({ title: "Later", dueOn: inDays(9), assigneeId: ben }, owner);
    const list = await get<TaskList>("/tasks", ben);
    expect(list.items.map((x) => [x.title, x.state])).toEqual([
      ["Late one", "overdue"],
      ["Today's", "due_soon"],
      ["Read the new crisis plan", "open"],
      ["Later", "open"],
    ]);
    expect(list.counts).toEqual({ not_done: 4, overdue: 1, due_soon: 1, done: 0, all: 4 });
    expect((await get<TaskList>("/tasks?state=overdue", ben)).items.map((x) => x.title)).toEqual(["Late one"]);
    expect(await get("/tasks/mine/counts", ben)).toEqual({ overdue: 1, dueToday: 1, open: 4, given: 0 });
    expect((await get<NavCounts>("/me/nav-counts", ben)).tasks).toBe(2);
  });

  it("TASK-02 makes the next task of a repeating one when it is done, once", async () => {
    const weekly = await make({ title: "Check the van log", dueOn: inDays(-1), assigneeId: ana, repeat: "weekly" }, ana);
    const done = await (await send(`/tasks/${weekly.id}/done`, "POST", { note: "Logged" }, ana)).json() as Task;
    expect(done).toMatchObject({ state: "done", done: { by: "Ana Field", note: "Logged" }, can: { edit: false, remove: false, finish: false } });
    // Done twice is still done once, and makes one next task.
    expect((await send(`/tasks/${weekly.id}/done`, "POST", {}, ana)).status).toBe(200);
    const next = (await get<TaskList>("/tasks", ana)).items.filter((x) => x.title === "Check the van log");
    expect(next).toHaveLength(1);
    expect(next[0]).toMatchObject({ dueOn: inDays(6), repeat: "weekly", state: "open" });
    expect((await get<TaskList>("/tasks?state=done", ana)).items.map((x) => x.id)).toContain(weekly.id);

    // TASK-02: undone by the person who did it, it is open again without its note, and the next one is gone.
    const undone = await (await send(`/tasks/${weekly.id}/reopen`, "POST", {}, ana)).json() as Task;
    expect(undone).toMatchObject({ state: "overdue", done: null, can: { finish: true } });
    expect((await get<TaskList>("/tasks", ana)).items.filter((x) => x.title === "Check the van log").map((x) => x.id)).toEqual([weekly.id]);
    // Open already: nothing to undo. Done again, it makes the next one again.
    expect((await send(`/tasks/${weekly.id}/reopen`, "POST", {}, ana)).status).toBe(200);
    await send(`/tasks/${weekly.id}/done`, "POST", {}, ana);
    const again = (await get<TaskList>("/tasks", ana)).items.filter((x) => x.title === "Check the van log");
    expect(again).toHaveLength(1);
    // The next one done as well: the first stays done.
    await send(`/tasks/${again[0]!.id}/done`, "POST", {}, ana);
    expect(await message(await send(`/tasks/${weekly.id}/reopen`, "POST", {}, ana))).toBe("It is too late to undo this. The task stays done");

    expect(nextDue("2027-01-31", "monthly")).toBe("2027-02-28");
    expect(nextDue("2027-12-15", "monthly")).toBe("2028-01-15");
    expect(nextDue("2027-02-28", "daily")).toBe("2027-03-01");
    expect(nextDue("2027-02-28", "none")).toBeNull();
  });

  it("TASK-04 D-139 shows open and done tasks together: the reader's own with those they gave, and everyone's to the Owner", async () => {
    const theirs = await get<TaskList>("/tasks?view=both&state=all", ana);
    const mine = await get<TaskList>("/tasks?view=mine&state=all", ana);
    const made = await get<TaskList>("/tasks?view=made&state=all", ana);
    expect(new Set(theirs.items.map((x) => x.id))).toEqual(new Set([...mine.items, ...made.items].map((x) => x.id)));
    const everyone = await get<TaskList>("/tasks?view=all&state=all", owner);
    expect(everyone.counts.all).toBe(everyone.counts.not_done + everyone.counts.done);
    expect(everyone.items).toHaveLength(everyone.counts.all);
    // Open ones first, then done ones.
    const done = everyone.items.map((x) => !!x.done);
    expect(done).toEqual([...done].sort((a, b) => Number(a) - Number(b)));
    expect(done).toContain(true);
    expect(done).toContain(false);
    expect((await send("/tasks?view=all&state=all", "GET", undefined, ana)).status).toBe(403);
  });

  it("TASK-01 lets the maker, the assignee and the office change a task, a new assignee is told, and done stays done", async () => {
    const task = await make({ title: "Order cards", dueOn: inDays(4), assigneeId: ana }, ana);
    // Ben cannot see a task between Ana and herself.
    expect((await send(`/tasks/${task.id}`, "PATCH", { title: "Mine now" }, ben)).status).toBe(404);
    const moved = (await (await send(`/tasks/${task.id}`, "PATCH", { assigneeId: ben, dueOn: inDays(6) }, ana)).json()) as Task;
    expect(moved).toMatchObject({ assignee: { id: ben }, dueOn: inDays(6), can: { edit: true, remove: true } });
    expect((await get<NotificationList>("/me/notifications", ben)).items.some((n) => n.kind === "task_assigned" && n.href === `/tasks/${task.id}`)).toBe(true);
    // Ben holds it now but did not make it: he may change it, not remove it.
    expect(await message(await send(`/tasks/${task.id}`, "DELETE", undefined, ben))).toBe("Only the person who made the task, or the office, can remove it");
    expect((await send(`/tasks/${task.id}/done`, "POST", {}, ben)).status).toBe(200);
    expect(await message(await send(`/tasks/${task.id}`, "PATCH", { title: "Again" }, owner))).toBe("A task that is done stays as it was");
    expect(await message(await send(`/tasks/${task.id}`, "DELETE", undefined, owner))).toBe("A task that is done is kept");
    await expect(withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`update app.tasks set title = 'x' where id = ${task.id}`))).rejects.toMatchObject({
      cause: { message: "a task that is done stays as it was" },
    });

    const gone = await make({ title: "Never mind", dueOn: inDays(2), assigneeId: ben }, ana);
    expect((await send(`/tasks/${gone.id}`, "DELETE", undefined, ana)).status).toBe(204);
    expect((await send(`/tasks/${gone.id}`, "GET", undefined, ana)).status).toBe(404);
    // The audit log keeps what happened to a task, never its words.
    const rows = await withTenant(t.app.db, { tenantId }, (tx) => tx.execute<{ detail: unknown }>(sql`select detail from app.audit_events where entity = 'task'`));
    expect(rows.length).toBeGreaterThan(5);
    expect(JSON.stringify(rows)).not.toContain("Never mind");
  });

  it("TASK-02 lets only the person who marked a task done undo it, and only for 10 minutes", async () => {
    const task = await make({ title: "Print the schedule", dueOn: inDays(1), assigneeId: ben }, ana);
    await send(`/tasks/${task.id}/done`, "POST", {}, ben);
    expect(await message(await send(`/tasks/${task.id}/reopen`, "POST", {}, ana))).toBe("It is too late to undo this. The task stays done");
    expect((await send(`/tasks/${task.id}/reopen`, "POST", {}, ben)).status).toBe(200);
    // The database holds the limit too, whoever asks.
    const old = await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute<{ id: string }>(sql`insert into app.tasks (title, due_on, assignee_id, created_by, done_at, done_by) values ('Old one', current_date, ${ben}, ${ben}, now() - interval '11 minutes', ${ben}) returning id`),
    );
    expect(await message(await send(`/tasks/${old[0]!.id}/reopen`, "POST", {}, ben))).toBe("It is too late to undo this. The task stays done");
    await expect(withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`update app.tasks set done_at = null, done_by = null where id = ${old[0]!.id}`))).rejects.toMatchObject({
      cause: { message: "a task that is done stays as it was" },
    });
  });

  it("TASK-01 tells the person who gave a task when someone else changes its due day", async () => {
    const moves = async (who: string, id: string) => (await get<NotificationList>("/me/notifications", who)).items.filter((n) => n.kind === "task_moved" && n.href === `/tasks/${id}`);
    const late = await make({ title: "Email Tasha's plan", dueOn: inDays(-2), assigneeId: ben }, owner);
    await send(`/tasks/${late.id}`, "PATCH", { dueOn: inDays(3) }, ben);
    const told = await moves(owner, late.id);
    // It says whose task it is, and none of its words.
    expect(told).toMatchObject([{ subject: "Ben Field" }]);
    expect(JSON.stringify(told)).not.toContain("Tasha");
    // The maker's own change, a change of words, and your own task tell nobody.
    await send(`/tasks/${late.id}`, "PATCH", { dueOn: inDays(4) }, owner);
    await send(`/tasks/${late.id}`, "PATCH", { notes: "Call first" }, ben);
    expect(await moves(owner, late.id)).toHaveLength(1);
    const own = await make({ title: "Mine", dueOn: inDays(1), assigneeId: ben }, ben);
    await send(`/tasks/${own.id}`, "PATCH", { dueOn: inDays(2) }, ben);
    expect(await moves(ben, own.id)).toEqual([]);
  });

  it("CRISIS-04 a call's follow-up task is a task: on My tasks, done on either side is done on both", async () => {
    const log = (followUpNote: string) =>
      send("/crisis-calls", "POST", {
        clientId,
        takenBy: owner,
        receivedAt: agencyNow(),
        caller: "Mother",
        concerns: ["elopement"],
        situation: "Left the house",
        outcome: "calmed",
        followUp: "task",
        followUpStaffId: ben,
        followUpNote,
      });
    const first = (await (await log("Visit the family")).json()) as CrisisCall;
    expect(first.followUp.taskId).not.toBeNull();
    // Ben cannot open the client, so he sees a crisis follow-up without the call or the name.
    expect(await get<Task>(`/tasks/${first.followUp.taskId}`, ben)).toMatchObject({ title: "", notes: "Visit the family", dueOn: inDays(1), fromCrisisCall: true, crisisCall: null, client: null });
    const task = await get<Task>(`/tasks/${first.followUp.taskId}`, owner);
    expect(task).toMatchObject({ crisisCall: { id: first.id, clientId, outcome: "calmed" }, client: { id: clientId }, can: { remove: false } });
    expect((await get<NotificationList>("/me/notifications", ben)).items.some((n) => n.href === `/tasks/${task.id}`)).toBe(true);
    // Its client stays, and it cannot be removed.
    expect(await message(await send(`/tasks/${task.id}`, "PATCH", { repeat: "daily" }, owner))).toMatch(/^A crisis call follow-up keeps its individual/);
    expect(await message(await send(`/tasks/${task.id}`, "DELETE", undefined, owner))).toMatch(/^A crisis call follow-up stays with its call/);
    // Reassigned, the call shows who holds it now.
    await send(`/tasks/${task.id}`, "PATCH", { assigneeId: ana }, owner);
    expect((await get<CrisisCallList>(`/crisis-calls?client=${clientId}&view=open`)).items.find((k) => k.id === first.id)!.followUp.staff).toMatchObject({ id: ana });

    // Done on the task: the call's follow-up is done.
    await send(`/tasks/${task.id}/done`, "POST", {}, owner);
    expect((await get<CrisisCallList>(`/crisis-calls?client=${clientId}&view=open`)).items.map((k) => k.id)).not.toContain(first.id);

    // Undone: the call waits for its follow-up again.
    await send(`/tasks/${task.id}/reopen`, "POST", {}, owner);
    expect((await get<CrisisCallList>(`/crisis-calls?client=${clientId}&view=open`)).items.map((k) => k.id)).toContain(first.id);
    await send(`/tasks/${task.id}/done`, "POST", {}, owner);

    // Done on the call: its task is done.
    const second = (await (await log("Phone the school")).json()) as CrisisCall;
    await send(`/crisis-calls/${second.id}/follow-up-done`, "POST", {});
    expect((await get<Task>(`/tasks/${second.followUp.taskId}`)).state).toBe("done");
  });
});
