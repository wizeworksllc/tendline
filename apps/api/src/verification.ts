// Settings: Visit verification (VISIT-02, APPR-01, PLAT-07). The rules are
// changed with PATCH /settings/rules; this reads them with last month's share
// of visits approved automatically.
import { Hono, type Context } from "hono";
import { sql } from "drizzle-orm";
import { withTenant, type Db, type Tx } from "@tendline/db";
import type { VerificationPage } from "@tendline/contracts";
import { agencyRules } from "./holidays.ts";
import { zoneOf, type Env } from "./http.ts";

async function load(tx: Tx): Promise<VerificationPage> {
  const [rules, [last]] = await Promise.all([
    agencyRules(tx),
    // A visit's latest decision says how it was approved; a reopened visit approved again counts once.
    tx.execute<{ month: string; approved: number; automatic: number }>(sql`
      select to_char(date_trunc('month', current_date) - interval '1 month', 'YYYY-MM') as month,
        count(*)::int as approved,
        count(*) filter (where d.decision = 'auto_approved')::int as automatic
      from app.visits v
      join lateral (select a.decision from app.approvals a where a.visit_id = v.id order by a.decided_at desc limit 1) d on true
      where v.scheduled_start >= date_trunc('month', current_date) - interval '1 month'
        and v.scheduled_start < date_trunc('month', current_date)
        and d.decision in ('approved', 'auto_approved')`),
  ]);
  return { rules, lastMonth: last! };
}

export function verificationRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);
  r.get("/verification", async (c) => c.json(await inTenant(c, load)));
  return r;
}
