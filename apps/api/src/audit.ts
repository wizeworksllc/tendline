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
) => ({
  actorType: c.var.userId ? ("staff" as const) : ("system" as const),
  actorId: c.var.userId,
  action,
  entity,
  entityId,
  clientId,
  detail,
});
