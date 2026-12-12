// WEB-11: the roles an agency is hiring for, kept in Settings: Website and
// shown on its careers page. People apply by email or on the agency's own
// hiring site; Tendline keeps no applications.
import { Hono, type Context } from "hono";
import { asc, count, eq, sql } from "drizzle-orm";
import { auditEvents, jobOpenings, withTenant, type Db, type Tx } from "@tendline/db";
import { MAX_JOB_OPENINGS, type JobOpening } from "@tendline/contracts";
import { audit, changedFields } from "./audit.ts";
import { fail, UUID, zoneOf, type Env } from "./http.ts";
import { Invalid, parseJobOpening } from "./parse.ts";

const NO_ROLE = "There is no such role";

/** Every role, open and closed, in the agency's order. */
export async function rolesOf(tx: Tx): Promise<JobOpening[]> {
  const rows = await tx
    .select()
    .from(jobOpenings)
    .orderBy(asc(jobOpenings.position), sql`${jobOpenings.title}->>'en'`);
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    area: r.area,
    schedule: r.schedule,
    description: r.description,
    applyEmail: r.applyEmail,
    applyUrl: r.applyUrl,
    position: r.position,
    open: r.open,
  }));
}

export function jobOpeningRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);

  r.post("/website/roles", async (c) => {
    const input = parseJobOpening(await c.req.json().catch(() => null), false) as Omit<JobOpening, "id" | "position" | "open" | "applyEmail" | "applyUrl"> & Partial<JobOpening>;
    const roles = await inTenant(c, async (tx) => {
      const [{ n }] = (await tx.select({ n: count() }).from(jobOpenings)) as [{ n: number }];
      if (n >= MAX_JOB_OPENINGS) throw new Invalid(`Keep ${MAX_JOB_OPENINGS} roles at most. Remove a closed one first`);
      const [row] = await tx
        .insert(jobOpenings)
        .values({ ...input, createdBy: c.var.userId, updatedBy: c.var.userId })
        .returning({ id: jobOpenings.id });
      await tx.insert(auditEvents).values(audit(c, "create", "job_opening", row!.id, null, {}));
      return rolesOf(tx);
    });
    return c.json({ roles }, 201);
  });

  r.patch("/website/roles/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NO_ROLE);
    const input = parseJobOpening(await c.req.json().catch(() => null), true);
    const roles = await inTenant(c, async (tx) => {
      const [was] = await tx.select().from(jobOpenings).where(eq(jobOpenings.id, id));
      if (!was) return null;
      const done = await tx
        .update(jobOpenings)
        .set({ ...input, updatedAt: new Date(), updatedBy: c.var.userId })
        .where(eq(jobOpenings.id, id))
        .returning({ id: jobOpenings.id });
      if (!done[0]) return null;
      await tx.insert(auditEvents).values(audit(c, "update", "job_opening", id, null, { fields: changedFields(was, input) }));
      return rolesOf(tx);
    });
    return roles ? c.json({ roles }) : fail(c, 404, "NOT_FOUND", NO_ROLE);
  });

  r.delete("/website/roles/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NO_ROLE);
    const roles = await inTenant(c, async (tx) => {
      const gone = await tx.delete(jobOpenings).where(eq(jobOpenings.id, id)).returning({ id: jobOpenings.id });
      if (!gone[0]) return null;
      await tx.insert(auditEvents).values(audit(c, "update", "job_opening", id, null, { removed: true }));
      return rolesOf(tx);
    });
    return roles ? c.json({ roles }) : fail(c, 404, "NOT_FOUND", NO_ROLE);
  });

  return r;
}
