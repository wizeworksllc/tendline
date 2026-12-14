import { sql } from "drizzle-orm";
import { cleanZone, clientScopeOf, type StaffRole } from "@tendline/contracts";
import type { Db, Tx } from "./client.ts";
import { homeOf } from "./placement.ts";

export interface TenantContext {
  tenantId: string;
  /** The staff member acting. With `roles`, it limits which clients the transaction sees (0031_client_scope.sql). */
  userId?: string | null;
  /** The person's roles. Missing means system work with no person: every client. */
  roles?: readonly StaffRole[];
  /**
   * PORTAL-01: a family member or facility contact, by their sign-in, with the
   * clients they are a contact for. They see those clients only, and only what
   * the portal policies allow (0035_portal.sql). Never set with userId or roles.
   */
  portal?: { userId: string; clientIds: readonly string[] };
  /**
   * D-26: the reader's device zone ("America/Denver"). Times are shown and read
   * on this clock. Missing or not a zone: the agency's. It never changes the
   * session TimeZone, so current_date stays the agency's day.
   */
  zone?: string | null;
}

/**
 * PLAT-01: the clients a person may see, worked out once per transaction
 * before the limit is set (roles-and-permissions.md, "Data scope by role").
 */
async function visibleClients(tx: Tx, me: string, roles: readonly StaffRole[]): Promise<{ own: string; crisis: string }> {
  const supervises = roles.includes("bcba");
  const crisis = roles.includes("crisis");
  const [own] = await tx.execute<{ ids: string | null }>(sql`
    select string_agg(distinct id::text, ',') as ids from (
      select c.id from app.clients c where c.bcba_id = ${me}
      union
      select t.client_id from app.client_team t
       where (t.ended_on is null or t.ended_on > current_date)
         and (t.staff_id = ${me} or (${supervises} and t.staff_id in (select s.id from app.staff s where s.supervisor_id = ${me})))
      union
      select v.client_id from app.visits v
       where (v.staff_id = ${me} or (${supervises} and v.staff_id in (select s.id from app.staff s where s.supervisor_id = ${me})))
         and v.scheduled_start > now() - interval '30 days'
    ) x`);
  const [onCall] = crisis
    ? await tx.execute<{ ids: string | null }>(sql`
        select string_agg(c.id::text, ',') as ids from app.clients c
         where 'crisis' = any(c.services)
           and exists (select 1 from app.on_call_shifts o where o.staff_id = ${me} and o.starts_at <= now() and o.ends_at > now())`)
    : [];
  return { own: own?.ids ?? "", crisis: onCall?.ids ?? "" };
}

/**
 * PLAT-01: whether another person may see one client, by the same rule as their own sign-in.
 * Run inside a transaction that already sees the client; nothing is widened.
 */
export async function clientVisibleTo(tx: Tx, staffId: string, roles: readonly StaffRole[], clientId: string): Promise<boolean> {
  if (clientScopeOf([...roles]) === "all") return true;
  const { own, crisis } = await visibleClients(tx, staffId, roles);
  return own.split(",").includes(clientId) || crisis.split(",").includes(clientId);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Runs `fn` in one transaction scoped to one tenant (TEN-01). Every query on
 * tenant data must go through here: without it, row-level security returns
 * nothing and rejects every write. The settings are transaction-local, so a
 * pooled connection never carries one tenant into the next request. The
 * session runs in the agency's time zone, so current_date is the agency's day;
 * app.viewer_zone() is the reader's (0038_viewer_zone.sql).
 *
 * TEN-09: the transaction opens in the agency's own database (placement.ts).
 * While the agency is moving it is read-only, so no change is left behind.
 */
export async function withTenant<T>(db: Db, ctx: TenantContext, fn: (tx: Tx) => Promise<T>): Promise<T> {
  if (!UUID.test(ctx.tenantId)) throw new Error("withTenant: tenantId must be a UUID");
  const home = await homeOf(db, ctx.tenantId);
  return home.db.transaction(async (tx) => {
    if (home.readOnly) await tx.execute(sql`set transaction read only`);
    await tx.execute(sql`
      select set_config('app.tenant_id', ${ctx.tenantId}, true),
             set_config('app.user_id', ${ctx.userId ?? ""}, true),
             set_config('app.roles', ${(ctx.roles ?? []).join(",")}, true),
             set_config('app.scope', 'all', true),
             set_config('app.portal', '', true),
             set_config('app.portal_user', '', true),
             set_config('TimeZone', coalesce(${home.timeZone}::text, platform.tenant_time_zone(${ctx.tenantId}::uuid), 'UTC'), true),
             app.set_viewer_zone(${cleanZone(ctx.zone) ?? ""})`);
    if (ctx.portal) {
      if (ctx.userId || ctx.roles) throw new Error("withTenant: a portal session has no staff member or roles");
      if (!UUID.test(ctx.portal.userId) || !ctx.portal.clientIds.every((id) => UUID.test(id))) throw new Error("withTenant: portal ids must be UUIDs");
      await tx.execute(sql`
        select set_config('app.client_ids', ${ctx.portal.clientIds.join(",")}, true), set_config('app.crisis_ids', '', true),
               set_config('app.scope', 'limited', true), set_config('app.portal', 'on', true),
               set_config('app.portal_user', ${ctx.portal.userId}, true)`);
    } else if (ctx.roles && clientScopeOf([...ctx.roles]) !== "all") {
      const ids = ctx.userId && UUID.test(ctx.userId) ? await visibleClients(tx, ctx.userId, ctx.roles) : { own: "", crisis: "" };
      await tx.execute(sql`
        select set_config('app.client_ids', ${ids.own}, true), set_config('app.crisis_ids', ${ids.crisis}, true),
               set_config('app.scope', 'limited', true)`);
    }
    return fn(tx);
  });
}

export interface ResolvedTenant {
  tenantId: string;
  tenantSlug: string;
  tenantStatus: "onboarding" | "active" | "suspended" | "closed";
  domainKind: "app" | "field" | "portal" | "website" | "card";
}

/** Lowercase, no port, no trailing dot: the form tenant_domains stores. */
export function normalizeHost(host: string): string {
  return host.trim().toLowerCase().replace(/:\d+$/, "").replace(/\.$/, "");
}

/** Host to tenant (TEN-02). `null` means unknown host: answer 404. */
export async function resolveTenant(db: Db, host: string): Promise<ResolvedTenant | null> {
  const bare = normalizeHost(host);
  const rows = await db.execute<{
    tenant_id: string;
    tenant_slug: string;
    tenant_status: ResolvedTenant["tenantStatus"];
    domain_kind: ResolvedTenant["domainKind"];
  }>(sql`select * from platform.resolve_tenant(${bare})`);
  const row = rows[0];
  if (!row) return null;
  return {
    tenantId: row.tenant_id,
    tenantSlug: row.tenant_slug,
    tenantStatus: row.tenant_status,
    domainKind: row.domain_kind,
  };
}

/**
 * TEN-08: an agency's switches as stored, read from the shared database, where
 * the routing row lives (a dedicated database holds only a copy). Read them
 * with tenantFlagOn from contracts, which knows each switch's default.
 */
export async function tenantFlags(db: Db, tenantId: string): Promise<Record<string, unknown>> {
  const [row] = await db.execute<{ flags: Record<string, unknown> | null }>(sql`select platform.tenant_feature_flags(${tenantId}::uuid) as flags`);
  if (!row?.flags) throw new Error(`tenantFlags: no agency ${tenantId}`);
  return row.flags;
}

/**
 * D-32: runs `fn` in one transaction as an operator, on platform tables only
 * (agencies, addresses, requests). The id must belong to an active operator
 * whose session the caller has checked; otherwise every platform policy fails
 * closed. Agency data still needs withTenant, one agency at a time.
 */
export async function withOperator<T>(db: Db, operatorId: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
  if (!UUID.test(operatorId)) throw new Error("withOperator: operatorId must be a UUID");
  return db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.operator_id', ${operatorId}, true)`);
    return fn(tx);
  });
}

/** Sign-in on the console address: the active operator behind a sign-in user, or null. */
export async function operatorForUser(db: Db, userId: string): Promise<{ id: string; roles: string[] } | null> {
  if (!UUID.test(userId)) return null;
  const [row] = await db.execute<{ id: string; roles: string[] }>(sql`select id, roles from platform.operator_for_user(${userId}::uuid)`);
  return row ?? null;
}

/** PLAT-01: whether this person is on the agency's staff and deactivated. Asked only after their password matched. */
export async function staffSwitchedOff(db: Db, userId: string, tenantId: string): Promise<boolean> {
  return withTenant(db, { tenantId }, async (tx) => {
    const [row] = await tx.execute<{ off: boolean }>(sql`select exists (select 1 from app.staff where user_id = ${userId}::uuid and not active) as off`);
    return row?.off ?? false;
  });
}
