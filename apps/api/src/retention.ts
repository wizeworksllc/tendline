// Settings: Record retention (Q-14, CLIENT-06). The Owner sets how long a
// discharged client's records are kept, and holds a client's records past
// their date. The page lists the records past their date and those coming up.
// Nothing here deletes a record: disposal waits for the Owner and counsel.
import { Hono, type Context } from "hono";
import { sql } from "drizzle-orm";
import { agencySettings, auditEvents, RETAINED_CLIENTS, withTenant, type Db, type Tx } from "@tendline/db";
import { RETENTION_DEFAULTS, RETENTION_SOON_DAYS, type RetentionPage, type RetentionRecord, type RetentionRules } from "@tendline/contracts";
import { audit } from "./audit.ts";
import { fail, UUID, zoneOf, type Env } from "./http.ts";
import { parseRecordsHold, parseRetention } from "./parse.ts";

type Row = { id: string; first_name: string; last_name: string; discharged_at: string; keep_until: string; records_hold: string | null; due: boolean; soon: boolean };

const record = (r: Row): RetentionRecord => ({
  clientId: r.id,
  name: `${r.first_name} ${r.last_name}`,
  discharged: r.discharged_at,
  keepUntil: r.keep_until,
  hold: r.records_hold,
});

async function rules(tx: Tx): Promise<RetentionRules> {
  const [row] = await tx.select({ years: agencySettings.retentionYears, minorAge: agencySettings.retentionMinorAge }).from(agencySettings);
  return row ?? RETENTION_DEFAULTS;
}

async function load(tx: Tx): Promise<RetentionPage> {
  const [current, rows, [count]] = await Promise.all([
    rules(tx),
    // The session runs in the agency's time zone, so current_date is its local day.
    tx.execute<Row>(sql`
      select k.id, k.first_name, k.last_name, k.discharged_at::text, k.keep_until::text, k.records_hold,
        k.keep_until <= current_date as due,
        k.keep_until <= current_date + ${RETENTION_SOON_DAYS}::int as soon
      from ${RETAINED_CLIENTS} k
      where k.records_hold is not null or k.keep_until <= current_date + ${RETENTION_SOON_DAYS}::int
      order by k.keep_until, k.last_name, k.first_name
      limit 500`),
    tx.execute<{ n: number }>(sql`select count(*)::int as n from ${RETAINED_CLIENTS} k`),
  ]);
  return {
    rules: current,
    due: rows.filter((r) => !r.records_hold && r.due).map(record),
    soon: rows.filter((r) => !r.records_hold && !r.due && r.soon).map(record),
    held: rows.filter((r) => r.records_hold).map(record),
    kept: count!.n,
  };
}

export function retentionRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) =>
    withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);

  r.get("/retention", async (c) => {
    const page = await inTenant(c, async (tx) => {
      const p = await load(tx);
      const count = p.due.length + p.soon.length + p.held.length;
      if (count) await tx.insert(auditEvents).values(audit(c, "view", "client", null, null, { list: "retention", count }));
      return p;
    });
    return c.json(page);
  });

  r.patch("/retention", async (c) => {
    const changes = parseRetention(await c.req.json().catch(() => null));
    const set = {
      ...(changes.years === undefined ? {} : { retentionYears: changes.years }),
      ...(changes.minorAge === undefined ? {} : { retentionMinorAge: changes.minorAge }),
    };
    const page = await inTenant(c, async (tx) => {
      await tx
        .insert(agencySettings)
        .values({ ...set, updatedBy: c.var.userId })
        .onConflictDoUpdate({ target: agencySettings.tenantId, set: { ...set, updatedAt: new Date(), updatedBy: c.var.userId } });
      await tx.insert(auditEvents).values(audit(c, "update", "agency_settings", null, null, { fields: Object.keys(set), ...set }));
      return load(tx);
    });
    return c.json(page);
  });

  // PUT /settings/retention/holds/:clientId { reason }: keep a discharged client's records past their date.
  // DELETE takes the hold off. The reason stays out of the audit log: it may name a court case.
  const hold = (c: Context<Env>, reason: string | null) => {
    const id = c.req.param("clientId")!;
    return inTenant(c, async (tx) => {
      const changed = await tx.execute<{ id: string }>(sql`
        update app.clients set records_hold = ${reason}, updated_at = now(), updated_by = ${c.var.userId}
        where id = ${id} and status = 'discharged' returning id`);
      if (!changed.length) return null;
      await tx.insert(auditEvents).values(audit(c, "update", "client", id, id, { fields: ["recordsHold"], status: reason ? "held" : "released" }));
      return load(tx);
    });
  };

  r.put("/retention/holds/:clientId", async (c) => {
    if (!UUID.test(c.req.param("clientId"))) return fail(c, 404, "NOT_FOUND", "No such individual");
    const page = await hold(c, parseRecordsHold(await c.req.json().catch(() => null)));
    return page ? c.json(page) : fail(c, 404, "NOT_FOUND", "Only a discharged individual's records can be held");
  });

  r.delete("/retention/holds/:clientId", async (c) => {
    if (!UUID.test(c.req.param("clientId"))) return fail(c, 404, "NOT_FOUND", "No such individual");
    const page = await hold(c, null);
    return page ? c.json(page) : fail(c, 404, "NOT_FOUND", "Only a discharged individual's records can be held");
  });

  return r;
}
