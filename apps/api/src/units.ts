// AUTH-03 (D-177): an authorization's units used and left. Its Regional Center
// writes them for each month or for all its dates, so "used" and "left" are this
// month's, or all of them. The database works it out (migration 0195), so the
// API, the worker and the worksheet count the same way.
import { sql, type SQL, type SQLWrapper } from "drizzle-orm";
import type { ServiceUnit, UnitsPeriod } from "@tendline/contracts";
import type { Tx } from "@tendline/db";
import { unitsFor } from "@tendline/domain";
import { minutesApart } from "./time.ts";

/** This month on the agency's calendar: units are billed by its months (D-26). */
export const THIS_MONTH = sql`to_char(current_date, 'YYYY-MM')`;

/** The month a visit counts in, as on the usage cards. */
export const monthOfVisit = (start: SQLWrapper) => sql`to_char(${start}, 'YYYY-MM')`;

/** The units an authorization has used in `month` (YYYY-MM). */
export const unitsUsedIn = (auth: SQLWrapper | string, month: SQL | string = THIS_MONTH) => sql<number>`app.units_used(${auth}, ${month})::float8`;

/** The units an authorization has left in `month` (YYYY-MM). Below 0 when more were used than it has. */
export const unitsLeftIn = (auth: SQLWrapper | string, month: SQL | string = THIS_MONTH) =>
  sql<number>`(app.units_for_month(${auth}, ${month}) - app.units_used(${auth}, ${month}))::float8`;

/** How the authorization's Regional Center writes its units, from its service. A community partner's are for each month (D-179). */
export const unitsPeriodOf = (vendorServiceId: SQLWrapper | string) =>
  sql<UnitsPeriod>`(select coalesce(r.units_period, 'month') from app.vendor_services s left join app.regional_centers r on r.id = s.regional_center_id where s.id = ${vendorServiceId})`;

/** One authorization's units left in `month`. */
export async function leftIn(tx: Tx, auth: string, month: string): Promise<number> {
  const [row] = await tx.execute<{ n: number }>(sql`select ${unitsLeftIn(auth, month)} as n`);
  return Number(row!.n);
}

/** Statuses of a visit booked and not approved yet: approval moves its units into units used. */
const BOOKED = sql`('scheduled', 'in_progress', 'submitted', 'sent_back')`;

/**
 * What a new visit in `month` can use on an authorization: the units left, and how many of them visits already
 * booked hold. By the month, only that month's. `except`: the visit being changed.
 */
export async function openIn(tx: Tx, auth: { id: string; vendorServiceId: string }, unit: ServiceUnit, month: string, except?: string): Promise<{ open: number; held: number; period: UnitsPeriod }> {
  const [row] = await tx.execute<{ open: number; period: UnitsPeriod }>(sql`select ${unitsLeftIn(auth.id, month)} as open, ${unitsPeriodOf(auth.vendorServiceId)} as period`);
  const sameMonth = row!.period === "month" ? sql`and ${monthOfVisit(sql`v.scheduled_start`)} = ${month}` : sql``;
  const booked = await tx.execute<{ units: string | null; minutes: number | null }>(sql`
    select v.units, ${minutesApart(sql`v.scheduled_start`, sql`v.scheduled_end`)} as minutes from app.visits v
    where v.authorization_id = ${auth.id} and v.status in ${BOOKED} ${sameMonth} ${except ? sql`and v.id <> ${except}` : sql``}`);
  const held = booked.reduce((sum, b) => sum + (b.units === null ? unitsFor(b.minutes ?? 0, unit) : Number(b.units)), 0);
  return { open: Number(row!.open), held: Math.round(held * 100) / 100, period: row!.period };
}
