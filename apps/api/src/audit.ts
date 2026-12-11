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
