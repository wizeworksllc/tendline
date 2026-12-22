// VISIT-08: behavior data during a visit. The consultant counts each target
// behavior from the client's final plans, and can time it, while the visit and
// its note are open. The phone sends the tallies as they stand; a repeat is the
// same write, so the offline queue can replay it safely (VISIT-06).
import { Hono, type Context } from "hono";
import { asc, eq } from "drizzle-orm";
import { auditEvents, visitBehaviors, visits, withTenant, type Db, type Tx } from "@tendline/db";
import { BEHAVIOR_MAX_COUNT, BEHAVIOR_MAX_SECONDS, VISIT_OPEN_STATUSES, type BehaviorTally, type VisitBehavior } from "@tendline/contracts";
import { audit } from "./audit.ts";
import { type Env, fail, UUID, zoneOf } from "./http.ts";
import { Invalid } from "./parse.ts";
import { targetBehaviors } from "./individual-notes.ts";

/** What was counted in the visit: only behaviors with a count or a time. */
async function savedBehaviors(tx: Tx, visitId: string): Promise<BehaviorTally[]> {
  return tx
    .select({ behavior: visitBehaviors.behavior, count: visitBehaviors.count, seconds: visitBehaviors.seconds })
    .from(visitBehaviors)
    .where(eq(visitBehaviors.visitId, visitId))
    .orderBy(asc(visitBehaviors.behavior));
}

/** Every target behavior in the plan's order, with what is counted so far; then any counted one the plan no longer lists. */
export async function behaviorsFor(tx: Tx, visitId: string, clientId: string): Promise<BehaviorTally[]> {
  const [targets, saved] = await Promise.all([targetBehaviors(tx, clientId), savedBehaviors(tx, visitId)]);
  const byName = new Map(saved.map((s) => [s.behavior, s]));
  return [
    ...targets.map((behavior) => byName.get(behavior) ?? { behavior, count: 0, seconds: 0 }),
    ...saved.filter((s) => !targets.includes(s.behavior)),
  ];
}

/** What the consultant recorded, in the plan's order; empty when nobody counted. For the staff visit record. */
export async function recordedBehaviors(tx: Tx, visitId: string, clientId: string): Promise<BehaviorTally[]> {
  const all = await behaviorsFor(tx, visitId, clientId);
  const saved = new Set((await savedBehaviors(tx, visitId)).map((t) => t.behavior));
  return saved.size ? all.filter((t) => saved.has(t.behavior)) : [];
}

const whole = (v: unknown, max: number, what: string) => {
  if (typeof v !== "number" || !Number.isInteger(v) || v < 0 || v > max) throw new Invalid(`${what} must be a whole number from 0 to ${max}`);
  return v;
};

function parseTallies(raw: unknown): BehaviorTally[] {
  const items = (raw as { items?: unknown } | null)?.items;
  if (!Array.isArray(items) || items.length > 50) throw new Invalid("Send the behaviors as a list of 50 or fewer");
  const seen = new Set<string>();
  return items.map((x) => {
    const it = (x ?? {}) as Record<string, unknown>;
    const behavior = typeof it.behavior === "string" ? it.behavior.trim() : "";
    if (!behavior || behavior.length > 120) throw new Invalid("Each behavior needs its name from the plan");
    if (seen.has(behavior)) throw new Invalid(`${behavior} is in the list twice`);
    seen.add(behavior);
    return { behavior, count: whole(it.count, BEHAVIOR_MAX_COUNT, "A count"), seconds: whole(it.seconds, BEHAVIOR_MAX_SECONDS, "A time") };
  });
}

export function behaviorRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);

  r.put("/visits/:id/behavior", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", "Not found");
    const tallies = parseTallies(await c.req.json().catch(() => null));
    const body = await inTenant(c, async (tx): Promise<VisitBehavior | null> => {
      const [v] = await tx.select({ status: visits.status, staffId: visits.staffId, clientId: visits.clientId }).from(visits).where(eq(visits.id, id));
      if (!v) return null;
      if (c.var.userId && c.var.userId !== v.staffId) throw new Invalid("Only the consultant on this visit can count its behaviors");
      if (v.status === "scheduled") throw new Invalid("Check in before you count behaviors");
      // Signing the note submits the visit, so this also locks the data with a signed note.
      if (!(VISIT_OPEN_STATUSES as readonly string[]).includes(v.status)) throw new Invalid("The visit is submitted, so the behavior data is locked");
      const allowed = new Set((await behaviorsFor(tx, id, v.clientId)).map((b) => b.behavior));
      const stranger = tallies.find((t) => !allowed.has(t.behavior));
      if (stranger) throw new Invalid(`${stranger.behavior} is not a target behavior in the individual's plan`);
      await tx.delete(visitBehaviors).where(eq(visitBehaviors.visitId, id));
      // A zero is kept: "it did not happen" is data, and it is not the same as "not counted".
      if (tallies.length) await tx.insert(visitBehaviors).values(tallies.map((t) => ({ visitId: id, ...t, updatedBy: c.var.userId })));
      // Counts only: a behavior's name is about the client, so it stays out of the log.
      const counted = tallies.filter((t) => t.count > 0 || t.seconds > 0).length;
      await tx.insert(auditEvents).values(audit(c, "update", "visit", id, v.clientId, { behavior: true, counted }));
      return { items: await behaviorsFor(tx, id, v.clientId) };
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", "Not found");
  });

  return r;
}
