// PLAT-03: every sign-in is in the agency's audit log, next to what the person did after it.
import { eq } from "drizzle-orm";
import { auditEvents, staff } from "./schema.ts";
import { withTenant } from "./tenant.ts";
import type { Db } from "./client.ts";

/**
 * One sign_in row in the agency the session was made on. Staff are named by their staff
 * record (the log joins on it); a portal contact by their sign-in, like every portal row.
 * The consultant app marks its rows, so the log says which app it came from.
 */
export async function recordSignIn(db: Db, input: { tenantId: string; userId: string; app: "staff" | "field" | "portal" }): Promise<void> {
  await withTenant(db, { tenantId: input.tenantId }, async (tx) => {
    if (input.app === "portal") {
      await tx.insert(auditEvents).values({ actorType: "portal", actorId: input.userId, action: "sign_in", entity: "session", entityId: null, clientId: null });
      return;
    }
    const [person] = await tx.select({ id: staff.id }).from(staff).where(eq(staff.userId, input.userId));
    await tx.insert(auditEvents).values({
      actorType: "staff",
      actorId: person?.id ?? null,
      action: "sign_in",
      entity: "session",
      entityId: null,
      clientId: null,
      deviceId: input.app === "field" ? "field-app" : null,
    });
  });
}
