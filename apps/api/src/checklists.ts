// STAFF-06: the agency's onboarding and offboarding steps, and each staff
// member's own copy to tick off (0152). A new staff member is given the
// onboarding steps; a last day (D-59), or being made inactive, gives the
// offboarding steps. Each step says who ticks it: the office, or the person.
import { Hono, type Context } from "hono";
import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { auditEvents, checklistSteps, staff, staffChecklistItems, withTenant, type Db, type Tx } from "@tendline/db";
import {
  CHECKLIST_MAX_STEPS,
  CHECKLIST_WHO,
  CHECKLISTS,
  type ChecklistKind,
  type ChecklistStep,
  type ChecklistSteps,
  type ChecklistWho,
  type StaffChecklist,
  type StaffChecklists,
} from "@tendline/contracts";
import { canAll } from "./access.ts";
import { audit } from "./audit.ts";
import { type Env, fail, UUID, zoneOf } from "./http.ts";
import { dayOf } from "./time.ts";
import { Invalid } from "./parse.ts";

const NO_STEP = "No step with that ID";
const NO_PERSON = "No staff member with that ID";
const NO_ITEM = "No checklist step with that ID";

const isList = (v: unknown): v is ChecklistKind => typeof v === "string" && (CHECKLISTS as readonly string[]).includes(v);
const isWho = (v: unknown): v is ChecklistWho => typeof v === "string" && (CHECKLIST_WHO as readonly string[]).includes(v);
const stepTitle = (v: unknown) => {
  const t = typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "";
  if (t.length < 1 || t.length > 200) throw new Invalid("Write the step in 200 characters or fewer");
  return t;
};

/**
 * Gives a person the agency's current steps of one list that they do not have
 * yet. Returns how many were given. A step is never given twice.
 */
export async function giveChecklist(tx: Tx, staffId: string, list: ChecklistKind, by: string | null): Promise<number> {
  const given = await tx.execute<{ id: string }>(sql`
    insert into app.staff_checklist_items (staff_id, list, step_id, title, who, position, given_by)
    select ${staffId}::uuid, s.list, s.id, s.title, s.who, s.position, ${by}::uuid
      from app.checklist_steps s
     where s.list = ${list} and s.archived_at is null
    on conflict (tenant_id, staff_id, step_id) do nothing
    returning id`);
  return given.length;
}

/** D-59: a last day taken back. The offboarding list goes too, unless a step of it was ticked. Returns how many steps went. */
export async function takeBackOffboarding(tx: Tx, staffId: string): Promise<number> {
  const gone = await tx.execute<{ id: string }>(sql`
    delete from app.staff_checklist_items i
     where i.staff_id = ${staffId} and i.list = 'offboarding'
       and not exists (select 1 from app.staff_checklist_items t where t.staff_id = ${staffId} and t.list = 'offboarding' and t.ticked_at is not null)
    returning id`);
  return gone.length;
}

async function stepsOf(tx: Tx): Promise<ChecklistSteps> {
  const rows = await tx
    .select({ id: checklistSteps.id, list: checklistSteps.list, title: checklistSteps.title, who: checklistSteps.who })
    .from(checklistSteps)
    .where(isNull(checklistSteps.archivedAt))
    .orderBy(asc(checklistSteps.position), asc(checklistSteps.createdAt));
  const of = (list: ChecklistKind): ChecklistStep[] => rows.filter((r) => r.list === list);
  return { onboarding: of("onboarding"), offboarding: of("offboarding") };
}

/** A person's lists as the reader sees them. Null when there is no such person. */
async function listsOf(tx: Tx, staffId: string, office: boolean, me: string | null): Promise<StaffChecklists | null> {
  const [person] = await tx.select({ active: staff.active, leavesOn: staff.leavesOn }).from(staff).where(eq(staff.id, staffId));
  if (!person) return null;
  const ticker = alias(staff, "ticker");
  const rows = await tx
    .select({ i: staffChecklistItems, givenOn: dayOf(staffChecklistItems.givenAt), at: sql<string | null>`to_char(${staffChecklistItems.tickedAt} at time zone app.viewer_zone(), 'YYYY-MM-DD"T"HH24:MI')`, by: ticker.name })
    .from(staffChecklistItems)
    .leftJoin(ticker, eq(ticker.id, staffChecklistItems.tickedBy))
    .where(eq(staffChecklistItems.staffId, staffId))
    .orderBy(asc(staffChecklistItems.position), asc(staffChecklistItems.givenAt));
  const lists: StaffChecklist[] = [];
  for (const list of CHECKLISTS) {
    const mine = rows.filter((r) => r.i.list === list);
    if (!mine.length) continue;
    lists.push({
      list,
      givenOn: mine.map((r) => r.givenOn!).sort()[0]!,
      items: mine.map(({ i, at, by }) => ({
        id: i.id,
        title: i.title,
        who: i.who,
        done: i.tickedAt && at ? { at, by: i.tickedBy && by ? { id: i.tickedBy, name: by } : null } : null,
        canTick: office || (i.who === "person" && staffId === me),
      })),
      done: mine.filter((r) => r.i.tickedAt).length,
    });
  }
  const canGive: ChecklistKind[] = [];
  if (office) {
    const missing = await tx.execute<{ list: ChecklistKind }>(sql`
      select distinct s.list from app.checklist_steps s
       where s.archived_at is null
         and not exists (select 1 from app.staff_checklist_items i where i.staff_id = ${staffId} and i.step_id = s.id)`);
    for (const { list } of missing) {
      // Offboarding starts with a last day, or once someone has left.
      if (list === "offboarding" && person.active && !person.leavesOn) continue;
      if (list === "onboarding" && !person.active) continue;
      canGive.push(list);
    }
    canGive.sort((a, b) => CHECKLISTS.indexOf(a) - CHECKLISTS.indexOf(b));
  }
  return { lists, canGive };
}

export function checklistRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);
  const office = (c: Context<Env>) => canAll(c.var.roles, "onboarding", "write");

  // The agency's steps (Settings: Onboarding).
  r.get("/settings/checklists", async (c) => c.json(await inTenant(c, stepsOf)));

  r.post("/settings/checklists", async (c) => {
    const raw = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!isList(raw?.list)) throw new Invalid("Choose onboarding or offboarding");
    const list = raw.list;
    const title = stepTitle(raw?.title);
    if (!isWho(raw?.who)) throw new Invalid("Choose who ticks this step");
    const who = raw.who;
    return c.json(
      await inTenant(c, async (tx) => {
        const [n] = await tx
          .select({ count: sql<number>`count(*)::int`, last: sql<number>`coalesce(max(${checklistSteps.position}), -1)::int` })
          .from(checklistSteps)
          .where(and(eq(checklistSteps.list, list), isNull(checklistSteps.archivedAt)));
        if (n!.count >= CHECKLIST_MAX_STEPS) throw new Invalid(`A list holds at most ${CHECKLIST_MAX_STEPS} steps`);
        const [row] = await tx
          .insert(checklistSteps)
          .values({ list, title, who, position: n!.last + 1, createdBy: c.var.userId, updatedBy: c.var.userId })
          .returning({ id: checklistSteps.id });
        await tx.insert(auditEvents).values(audit(c, "create", "checklist", row!.id, null, { list }));
        return stepsOf(tx);
      }),
      201,
    );
  });

  // Change a step's words or who ticks it. Lists already given keep the words they had.
  r.put("/settings/checklists/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NO_STEP);
    const raw = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
    const title = stepTitle(raw?.title);
    if (!isWho(raw?.who)) throw new Invalid("Choose who ticks this step");
    const who = raw.who;
    const body = await inTenant(c, async (tx) => {
      const [row] = await tx
        .update(checklistSteps)
        .set({ title, who, updatedAt: new Date(), updatedBy: c.var.userId })
        .where(and(eq(checklistSteps.id, id), isNull(checklistSteps.archivedAt)))
        .returning({ list: checklistSteps.list });
      if (!row) return null;
      await tx.insert(auditEvents).values(audit(c, "update", "checklist", id, null, { list: row.list, fields: ["title", "who"] }));
      return stepsOf(tx);
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NO_STEP);
  });

  // Move a step up (-1) or down (1) in its list.
  r.post("/settings/checklists/:id/move", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NO_STEP);
    const raw = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
    if (raw?.by !== -1 && raw?.by !== 1) throw new Invalid("Move a step by -1 (up) or 1 (down)");
    const by = raw.by;
    const body = await inTenant(c, async (tx) => {
      const [step] = await tx.select({ list: checklistSteps.list }).from(checklistSteps).where(and(eq(checklistSteps.id, id), isNull(checklistSteps.archivedAt)));
      if (!step) return null;
      const order = (await stepsOf(tx))[step.list].map((s) => s.id);
      const from = order.indexOf(id);
      const to = from + by;
      if (to < 0 || to >= order.length) return stepsOf(tx);
      [order[from], order[to]] = [order[to]!, order[from]!];
      for (const [position, stepId] of order.entries()) await tx.update(checklistSteps).set({ position }).where(eq(checklistSteps.id, stepId));
      await tx.insert(auditEvents).values(audit(c, "update", "checklist", id, null, { list: step.list, fields: ["position"] }));
      return stepsOf(tx);
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NO_STEP);
  });

  // Take a step off the list. Anyone already given it keeps it.
  r.post("/settings/checklists/:id/archive", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NO_STEP);
    const body = await inTenant(c, async (tx) => {
      const [row] = await tx
        .update(checklistSteps)
        .set({ archivedAt: new Date(), updatedAt: new Date(), updatedBy: c.var.userId })
        .where(and(eq(checklistSteps.id, id), isNull(checklistSteps.archivedAt)))
        .returning({ list: checklistSteps.list });
      if (!row) return null;
      await tx.insert(auditEvents).values(audit(c, "update", "checklist", id, null, { list: row.list, archived: true }));
      return stepsOf(tx);
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NO_STEP);
  });

  // One person's lists, for the office.
  r.get("/staff/:id/checklists", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NO_PERSON);
    const body = await inTenant(c, (tx) => listsOf(tx, id, office(c), c.var.userId));
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NO_PERSON);
  });

  // The reader's own lists, on Settings: Profile.
  r.get("/me/checklists", async (c) => {
    const me = c.var.userId;
    if (!me) return c.json({ lists: [], canGive: [] } satisfies StaffChecklists);
    const body = await inTenant(c, (tx) => listsOf(tx, me, false, me));
    return c.json(body ?? ({ lists: [], canGive: [] } satisfies StaffChecklists));
  });

  // Give someone the agency's steps they do not have yet: someone who started before the list, or steps added since.
  r.post("/staff/:id/checklists/:list", async (c) => {
    const id = c.req.param("id");
    const list = c.req.param("list");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NO_PERSON);
    if (!isList(list)) return fail(c, 404, "NOT_FOUND", "No such list");
    const body = await inTenant(c, async (tx) => {
      const before = await listsOf(tx, id, true, c.var.userId);
      if (!before) return null;
      if (!before.canGive.includes(list)) throw new Invalid(list === "offboarding" ? "Set a last day first. Offboarding starts with it" : "There are no new steps to give");
      const count = await giveChecklist(tx, id, list, c.var.userId);
      await tx.insert(auditEvents).values(audit(c, "create", "checklist", null, null, { staffId: id, list, count }));
      return listsOf(tx, id, true, c.var.userId);
    });
    return body ? c.json(body, 201) : fail(c, 404, "NOT_FOUND", NO_PERSON);
  });

  // Tick or untick a step. The office ticks any; a person ticks their own steps marked for them.
  r.post("/checklist-items/:id/tick", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NO_ITEM);
    const raw = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
    if (typeof raw?.done !== "boolean") throw new Invalid("done must be true or false");
    const done = raw.done;
    const isOffice = office(c);
    const body = await inTenant(c, async (tx) => {
      const [item] = await tx.select().from(staffChecklistItems).where(eq(staffChecklistItems.id, id));
      if (!item) return null;
      if (!isOffice && !(item.who === "person" && item.staffId === c.var.userId)) throw new Invalid("The office ticks this step");
      if (done !== (item.tickedAt !== null)) {
        await tx
          .update(staffChecklistItems)
          .set(done ? { tickedAt: new Date(), tickedBy: c.var.userId } : { tickedAt: null, tickedBy: null })
          .where(eq(staffChecklistItems.id, id));
        await tx.insert(auditEvents).values(audit(c, "update", "checklist", id, null, { staffId: item.staffId, list: item.list, done }));
      }
      return listsOf(tx, item.staffId, isOffice, c.var.userId);
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NO_ITEM);
  });

  return r;
}
