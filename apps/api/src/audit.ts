// One audit row (PLAT-03). Detail never carries client data: counts, field
// names and statuses only.
import type { Context } from "hono";
import type { AuditEntity } from "@tendline/contracts";
import type { Env } from "./http.ts";

export const audit = (
  c: Context<Env>,
  action: "view" | "create" | "update" | "sign" | "export" | "share",
  entity: AuditEntity,
  entityId: string | null,
  clientId: string | null,
  detail = {},
) =>
  // TEN-10: under support access the operator is the actor, and the grant is named, so the Owner sees who did it.
  c.var.support
    ? { actorType: "platform" as const, actorId: c.var.support.operatorId, action, entity, entityId, clientId, detail: { ...detail, support: c.var.support.requestId } }
    : {
        actorType: c.var.userId ? ("staff" as const) : ("system" as const),
        actorId: c.var.userId,
        action,
        entity,
        entityId,
        clientId,
        detail,
      };

/**
 * PLAT-03: the fields a change really changed. A form sends every field, so listing what was sent
 * named nothing: a corrected UCI read the same as a saved form. Values compare as JSON, so arrays
 * and dates compare by value, and a missing value equals null.
 */
export const changedFields = (was: object, input: object): string[] =>
  Object.entries(input)
    .filter(([k, v]) => JSON.stringify((was as Record<string, unknown>)[k] ?? null) !== JSON.stringify(v ?? null))
    .map(([k]) => k);
