// EXP-02, EXP-03 (D-164): who may change a visit's miles and expenses, and what
// a change does to a log that was already approved. Open until the money is
// paid: every change is audited, and one the consultant makes after approval
// sends the log back to review.
import { eq, sql } from "drizzle-orm";
import { approvals, authorizations, staff, visits, type Tx } from "@tendline/db";
import { VISIT_COSTS_OFFICE_ROLES, type StaffRole, type VisitCostsLock } from "@tendline/contracts";
import { mayChangeCosts } from "@tendline/domain";
import type { Context } from "hono";
import type { Env } from "./http.ts";
import { Invalid } from "./parse.ts";

const OFFICE: readonly StaffRole[] = VISIT_COSTS_OFFICE_ROLES;
/** Kept with the decision, so the reviewer reads why the log came back. */
const CHANGED = "Miles or expenses changed after approval";

/** What closes a visit's miles and expenses: the pay period it was paid in, else the invoice it is on. */
export const costsLockOf = (v: { payPeriodId: string | null; invoiceLineId: string | null }): VisitCostsLock | null => (v.payPeriodId ? "paid" : v.invoiceLineId ? "invoiced" : null);

/** The visit, held until the change is saved, when the signed-in person may change its costs. Throws Invalid with what to do otherwise. */
export async function visitForCosts(c: Context<Env>, tx: Tx, id: string) {
  const [v] = await tx
    .select({
      id: visits.id,
      staffId: visits.staffId,
      clientId: visits.clientId,
      authorizationId: visits.authorizationId,
      status: visits.status,
      units: visits.units,
      flags: visits.flags,
      checkInAt: visits.checkInAt,
      payPeriodId: visits.payPeriodId,
      invoiceLineId: visits.invoiceLineId,
    })
    .from(visits)
    .where(eq(visits.id, id))
    .for("update");
  if (!v) return null;
  const own = v.staffId === c.var.userId;
  if (!own && !c.var.roles.some((r) => OFFICE.includes(r))) {
    const [who] = await tx.select({ name: staff.name }).from(staff).where(eq(staff.id, v.staffId));
    throw new Invalid(`Only ${who?.name ?? "the consultant"} or the office can change this visit's miles and expenses`);
  }
  // D-170: before the visit too. One that did not happen has none.
  if (!v.checkInAt && v.status !== "scheduled") throw new Invalid("This visit did not take place, so it has no miles or expenses");
  const lock = costsLockOf(v);
  if (lock === "paid") throw new Invalid("This visit is already in a payroll file, so its miles and expenses can't change");
  if (!mayChangeCosts(lock, own)) throw new Invalid("This visit is already billed. Ask the office to change its miles or expenses");
  return { ...v, own };
}

/** After a change: the consultant's own change to an approved log puts it back in review. The office's leaves it approved. */
export async function costsChanged(c: Context<Env>, tx: Tx, v: NonNullable<Awaited<ReturnType<typeof visitForCosts>>>): Promise<boolean> {
  if (!v.own || v.status !== "approved") return false;
  await tx.update(visits).set({ status: "submitted", updatedAt: new Date(), updatedBy: c.var.userId }).where(eq(visits.id, v.id));
  await tx.insert(approvals).values({ visitId: v.id, decision: "reopened", comment: CHANGED, decidedBy: c.var.userId });
  // The authorization counts approved units only.
  if (v.units) {
    await tx
      .update(authorizations)
      .set({ unitsUsed: sql`greatest(0, ${authorizations.unitsUsed} - ${v.units})` })
      .where(eq(authorizations.id, v.authorizationId));
  }
  return true;
}
