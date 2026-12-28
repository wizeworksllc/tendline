// PLAT-03: sign-ins, the ones that failed, sign-outs, new passwords and changes to two-step sign-in are in the
// agency's audit log, next to what the person did. The console's own are in the
// operator log (TEN-06). Nothing typed is ever kept: no address, password or code.
import { eq } from "drizzle-orm";
import type { OperatorEventAction, OperatorEventDetail, TwoStepChange } from "@tendline/contracts";
import { auditEvents, clientContacts, operatorEvents, staff } from "./schema.ts";
import { operatorForUser, withOperator, withTenant } from "./tenant.ts";
import type { Db } from "./client.ts";

export interface AccessEvent {
  tenantId: string;
  /** Whose account it was. Null when a failed sign-in named nobody. */
  userId: string | null;
  app: "staff" | "field" | "portal";
  /** "password": a new password was set from the emailed link. */
  what: "sign_in" | "sign_in_failed" | "sign_out" | "password" | "two_step";
  /** A sign-out nobody asked for: the idle limit passed. */
  idle?: boolean;
  /** two_step: what changed. */
  twoStep?: TwoStepChange;
}

/**
 * One row in the agency the request came to. Staff are named by their staff record
 * (the log joins on it); a portal contact by their sign-in, like every portal row.
 * The consultant app marks its rows, so the log says which app it came from. An
 * account that is nobody's in this agency is a row with no person.
 */
export async function recordAccess(db: Db, e: AccessEvent): Promise<void> {
  await withTenant(db, { tenantId: e.tenantId }, async (tx) => {
    const [person] = !e.userId
      ? []
      : e.app === "portal"
        ? await tx.select({ id: clientContacts.userId }).from(clientContacts).where(eq(clientContacts.userId, e.userId)).limit(1)
        : await tx.select({ id: staff.id }).from(staff).where(eq(staff.userId, e.userId));
    await tx.insert(auditEvents).values({
      actorType: !person ? "system" : e.app === "portal" ? "portal" : "staff",
      actorId: person?.id ?? null,
      action: e.what === "password" || e.what === "two_step" ? "update" : e.what,
      entity: "session",
      entityId: null,
      clientId: null,
      deviceId: e.app === "field" ? "field-app" : null,
      detail: { ...(e.idle ? { idle: true } : {}), ...(e.twoStep ? { twoStep: e.twoStep } : {}), ...(e.what === "password" ? { fields: ["password"] } : {}), ...(e.what === "sign_in_failed" && e.app === "portal" ? { list: "portal" } : {}) },
    });
  });
}

/** The same for the operator console. An account that is not an operator's has nobody to log it under. */
export async function recordOperatorAccess(db: Db, userId: string, action: Extract<OperatorEventAction, "signed_in" | "sign_in_failed" | "signed_out" | "two_step_changed" | "password_set">, detail: Pick<OperatorEventDetail, "idle" | "twoStep"> = {}): Promise<void> {
  const operator = await operatorForUser(db, userId);
  if (!operator) return;
  await withOperator(db, operator.id, (tx) => tx.insert(operatorEvents).values({ operatorId: operator.id, action, tenantId: null, detail }));
}
