// One audit row (PLAT-03). Detail never carries client data: counts, field
// names and statuses only.
import type { Context } from "hono";
import { sql } from "drizzle-orm";
import { auditEvents, type Tx } from "@tendline/db";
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

/** A picture is asked for again on every page it shows on: one row per reader and picture in this many minutes. */
const SEEN_MINUTES = 10;

/** PLAT-03: writes a view row unless the same reader already has one for the same record in the last few minutes. */
export async function auditSeen(tx: Tx, row: ReturnType<typeof audit>): Promise<void> {
  const [had] = await tx.execute<{ id: string }>(sql`
    select id from ${auditEvents}
     where client_id is not distinct from ${row.clientId}::uuid and entity = ${row.entity} and entity_id is not distinct from ${row.entityId}::uuid
       and action = ${row.action} and actor_id is not distinct from ${row.actorId}::uuid
       and at >= now() - make_interval(mins => ${SEEN_MINUTES})
     limit 1`);
  if (!had) await tx.insert(auditEvents).values(row);
}

/**
 * PLAT-03: the fields a change really changed. A form sends every field, so listing what was sent
 * named nothing: a corrected UCI read the same as a saved form. Values compare as JSON, so arrays
 * and dates compare by value, and a missing value equals null.
 */
export const changedFields = (was: object, input: object): string[] =>
  Object.entries(input)
    .filter(([k, v]) => JSON.stringify((was as Record<string, unknown>)[k] ?? null) !== JSON.stringify(v ?? null))
    .map(([k]) => k);
