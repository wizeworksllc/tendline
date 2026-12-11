// Settings: Payroll file (PAY-01, Q-09). How the pay period file is laid out,
// the earning codes for mileage and expenses, and who still needs a payroll ID.
// The rules change with PATCH /settings/rules.
import { Hono, type Context } from "hono";
import { sql } from "drizzle-orm";
import { withTenant, type Db, type Tx } from "@tendline/db";
import type { PayrollFilePage } from "@tendline/contracts";
import { agencyRules } from "./holidays.ts";
import { zoneOf, type Env } from "./http.ts";

async function load(tx: Tx): Promise<PayrollFilePage> {
  const [rules, missing] = await Promise.all([
    agencyRules(tx),
    // People paid for visits or sessions: active, with a role that delivers them.
    tx.execute<{ id: string; name: string }>(sql`
      select id, name from app.staff
      where active and payroll_id is null and roles && '{consultant,bcba,crisis}'::text[]
      order by name limit 200`),
  ]);
  return {
    layout: rules.payrollLayout,
    mileageCode: rules.payrollMileageCode,
    expenseCode: rules.payrollExpenseCode,
    missing: [...missing],
  };
}

export function payrollFileRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);
  r.get("/payroll-file", async (c) => c.json(await inTenant(c, load)));
  return r;
}
