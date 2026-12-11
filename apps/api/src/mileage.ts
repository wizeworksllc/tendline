// Settings: Mileage (EXP-01, EXP-02, EXP-04, PLAT-07). The rate per mile, by
// the day it starts, beside the rules in agency settings.
import { Hono, type Context } from "hono";
import { desc, eq, sql } from "drizzle-orm";
import { auditEvents, mileageRates, withTenant, type Db, type Tx } from "@tendline/db";
import type { MileagePage } from "@tendline/contracts";
import { audit } from "./audit.ts";
import { agencyRules } from "./holidays.ts";
import { type Env, fail, pgCode, UUID, zoneOf } from "./http.ts";
import { Invalid, parseMileageRate } from "./parse.ts";

const NOT_FOUND = "No mileage rate with that ID";

/** today is the agency's (D-26): a rate takes effect on the agency's calendar. */
async function load(tx: Tx): Promise<MileagePage> {
  const [[day], rates, rules] = await Promise.all([
    tx.execute<{ today: string }>(sql`select current_date::text as today`),
    tx
      .select({ id: mileageRates.id, rateMills: mileageRates.rateMills, effectiveFrom: mileageRates.effectiveFrom })
      .from(mileageRates)
      .orderBy(desc(mileageRates.effectiveFrom)),
    agencyRules(tx),
  ]);
  const today = day!.today;
  return { today, rates, currentRateId: rates.find((r) => r.effectiveFrom <= today)?.id ?? null, rules };
}

export function mileageRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);

  r.get("/mileage", async (c) => c.json(await inTenant(c, load)));

  // A new rate starts after today, so visits already done keep their rate. The agency's first rate can start any day.
  r.post("/mileage/rates", async (c) => {
    const rate = parseMileageRate(await c.req.json().catch(() => null));
    try {
      const page = await inTenant(c, async (tx) => {
        const before = await load(tx);
        if (before.rates.length && rate.effectiveFrom <= before.today) throw new Invalid("A new rate starts after today. Visits already done keep the rate on their date");
        await tx.insert(mileageRates).values({ ...rate, createdBy: c.var.userId });
        await tx.insert(auditEvents).values(audit(c, "update", "agency_settings", null, null, { fields: ["mileageRate"], addedFrom: rate.effectiveFrom }));
        return load(tx);
      });
      return c.json(page, 201);
    } catch (e) {
      if (pgCode(e) === "23505") return fail(c, 400, "DUPLICATE", "There is already a rate starting on that date");
      throw e;
    }
  });

  // Only a rate that has not started can be removed; the database enforces it.
  r.delete("/mileage/rates/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    try {
      const page = await inTenant(c, async (tx) => {
        const removed = await tx.delete(mileageRates).where(eq(mileageRates.id, id)).returning({ effectiveFrom: mileageRates.effectiveFrom });
        if (!removed.length) return null;
        await tx.insert(auditEvents).values(audit(c, "update", "agency_settings", null, null, { fields: ["mileageRate"], removedFrom: removed[0]!.effectiveFrom }));
        return load(tx);
      });
      return page ? c.json(page) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
    } catch (e) {
      if (pgCode(e) === "42501") return fail(c, 400, "RATE_STARTED", "This rate has started. Add a new rate with a later start date");
      throw e;
    }
  });

  return r;
}
