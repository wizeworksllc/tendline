// TEN-10, D-32: a Tendline operator inside one agency's staff app, under an
// approved break-glass grant. The console makes a one-time ticket for the
// operator who holds the grant; the staff app trades it here for a support
// session and keeps that in a cookie on the agency's address. Every request
// under it checks that the grant still runs (0048_support_sessions.sql), and
// everything done is audited as the operator (audit.ts). A support session
// unused for 15 minutes ends, like a staff sign-in (PLAT-01, 0101).
import { createHash, randomBytes } from "node:crypto";
import { Hono, type Context } from "hono";
import { getCookie } from "hono/cookie";
import { sql } from "drizzle-orm";
import { resolveTenant, withTenant, type Db } from "@tendline/db";
import { IDLE_HEADER, SUPPORT_COOKIE, type SupportAccess, type SupportEntered } from "@tendline/contracts";
import { fail } from "./http.ts";

/** How long a ticket from the console works. */
export const TICKET_MS = 60_000;

/** A new random token, for a ticket or a session. Only its hash is stored. */
export const newToken = () => randomBytes(32).toString("base64url");
export const tokenHash = (token: string) => createHash("sha256").update(token).digest("hex");

/** The support access on this request, from its cookie: either name, plain or __Secure-. */
export function supportToken(c: Context): string | null {
  return getCookie(c, SUPPORT_COOKIE) ?? getCookie(c, `__Secure-${SUPPORT_COOKIE}`) ?? null;
}

export interface SupportGrant extends SupportAccess {
  operatorId: string;
}

type GrantRow = {
  request_id: string;
  operator_id: string;
  operator_name: string;
  access: "read" | "write";
  ends_at: Date | string;
};

const grantOf = (r: GrantRow): SupportGrant => ({
  requestId: r.request_id,
  operatorId: r.operator_id,
  operatorName: r.operator_name,
  access: r.access,
  endsAt: new Date(r.ends_at).toISOString(),
});

/**
 * The running grant behind a support cookie on this agency, and marks the
 * session used now. "idle" when it went idleMinutes without use: it is ended
 * (PLAT-01 automatic logoff). Null when there is no running grant.
 */
export async function supportInUse(db: Db, token: string, tenantId: string, idleMinutes: number): Promise<SupportGrant | "idle" | null> {
  const [row] = await db.execute<GrantRow & { idle: boolean }>(
    sql`select * from platform.use_support_session(${tokenHash(token)}, ${tenantId}::uuid, ${idleMinutes}::integer)`,
  );
  if (!row) return null;
  if (!row.idle) return grantOf(row);
  await endIdleSupport(db, idleMinutes, tokenHash(token));
  return "idle";
}

/**
 * Logs support sessions that went the idle limit without use, each once: the one
 * just asked with, or (the API's pass, every minute) every one nobody came back to.
 */
export async function endIdleSupport(db: Db, idleMinutes: number, hash: string | null = null): Promise<void> {
  const ended = await db.execute<Omit<GrantRow, "ends_at"> & { tenant_id: string }>(sql`select * from platform.end_idle_support_sessions(${idleMinutes}::integer, ${hash})`);
  for (const s of ended) await record(db, s.tenant_id, { requestId: s.request_id, operatorId: s.operator_id, operatorName: s.operator_name, access: s.access }, "left", true);
}

/** One line in the agency's audit log, as the operator. Names no client. */
const record = (db: Db, tenantId: string, g: Omit<SupportGrant, "endsAt">, event: "opened" | "left", idle = false) =>
  withTenant(db, { tenantId }, (tx) =>
    tx.execute(sql`insert into app.audit_events (actor_id, actor_type, action, entity, detail)
      values (${g.operatorId}, 'platform', 'break_glass', 'support_access', ${JSON.stringify({ event, operator: g.operatorName, access: g.access, request: g.requestId, ...(idle ? { idle } : {}) })}::jsonb)`),
  );

/** Served on the agency's staff app address, before the staff sign-in check. */
export function supportRoutes(db: Db, opts: { hostOf: (c: Context) => string; idleMinutes: number }) {
  const r = new Hono();

  r.post("/enter", async (c) => {
    const tenant = await resolveTenant(db, opts.hostOf(c));
    if (!tenant || tenant.domainKind !== "app") return fail(c, 404, "NOT_FOUND", "Not found");
    const body = (await c.req.json().catch(() => null)) as { ticket?: unknown } | null;
    const ticket = typeof body?.ticket === "string" ? body.ticket : "";
    const token = newToken();
    const [row] = ticket
      ? await db.execute<GrantRow>(sql`select * from platform.open_support_session(${tokenHash(ticket)}, ${tokenHash(token)}, ${tenant.tenantId}::uuid)`)
      : [];
    if (!row) return fail(c, 403, "FORBIDDEN", "This link has been used or has run out. Open the agency again from the console");
    const grant = grantOf(row);
    await record(db, tenant.tenantId, grant, "opened");
    const access = { requestId: grant.requestId, operatorName: grant.operatorName, access: grant.access, endsAt: grant.endsAt };
    return c.json({ token, access } satisfies SupportEntered);
  });

  r.post("/leave", async (c) => {
    const tenant = await resolveTenant(db, opts.hostOf(c));
    const token = supportToken(c);
    if (!tenant || !token) return c.json({ ok: true });
    // One that was idle too long is logged as that, not as left too.
    const grant = await supportInUse(db, token, tenant.tenantId, opts.idleMinutes);
    await db.execute(sql`select platform.leave_support_session(${tokenHash(token)})`);
    if (grant && grant !== "idle") await record(db, tenant.tenantId, grant, "left", c.req.header(IDLE_HEADER) === "1");
    return c.json({ ok: true });
  });

  return r;
}
