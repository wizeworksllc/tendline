// PLAT-01 automatic logoff (hipaa-compliance.md): a web session that went
// longer than the idle limit without use is ended. Use is any request the
// person's screens make, and the "still here" call their browser makes while
// they type or move the mouse. Writes at most every 5 seconds per session.
// Each one ended is a sign-out in the log of the place it was at (PLAT-03, D-166).
import { sql, type SQL } from "drizzle-orm";
import type { Db } from "./client.ts";
import { recordAccess, recordOperatorAccess } from "./sign-in-audit.ts";

/** The apps the idle limit is for. The consultant app locks on the phone instead. */
type TimedApp = "staff" | "portal" | "console";

/**
 * Ends the sessions `which` picks and logs each once: the update marks a
 * session, and only the caller that marked it writes the row. An ended session
 * expires within 2 minutes; until then every request with it gets the same
 * answer, so the page and its layout, asking at once, both say why.
 */
async function endIdle(db: Db, which: SQL, on?: TimedApp): Promise<number> {
  const ended = await db.execute<{ id: string; user_id: string; tenant_id: string | null; app: TimedApp | null }>(sql`
    update auth.session set idle_at = now(), expires_at = least(expires_at, now() + interval '2 minutes')
    where idle_at is null and ${which}
    returning id, user_id, active_organization_id as tenant_id, app`);
  for (const s of ended) {
    const app = on ?? s.app;
    try {
      if (app === "console") await recordOperatorAccess(db, s.user_id, "signed_out", { idle: true });
      else if (app && s.tenant_id) await recordAccess(db, { tenantId: s.tenant_id, userId: s.user_id, app, what: "sign_out", idle: true });
    } catch (e) {
      // Not logged: give the mark back, so the next request or pass logs it.
      await db.execute(sql`update auth.session set idle_at = null where id = ${s.id}::uuid`);
      throw e;
    }
  }
  return ended.length;
}

/** True when the session is still in use, and marks it used now. False when it was idle too long: it is ended, and never used again. */
export async function sessionInUse(db: Db, sessionId: string, idleMinutes: number, app: TimedApp): Promise<boolean> {
  const [row] = await db.execute<{ live: boolean }>(sql`
    with cur as (
      select id, idle_at is null and last_seen_at >= now() - make_interval(mins => ${idleMinutes}) as live, last_seen_at
      from auth.session where id = ${sessionId}::uuid
    ), used as (
      update auth.session s set last_seen_at = now()
      from cur where s.id = cur.id and cur.live and cur.last_seen_at < now() - interval '5 seconds'
      returning s.id
    )
    select live from cur`);
  if (row?.live) return true;
  await endIdle(db, sql`id = ${sessionId}::uuid`, app);
  return false;
}

/**
 * The sessions nobody came back to: a closed tab, a laptop that slept. The API
 * runs it every minute. One minute past the limit, so a browser that is still
 * open signs itself out first. Returns how many it ended.
 */
export const endIdleSessions = (db: Db, idleMinutes: number): Promise<number> =>
  endIdle(db, sql`app in ('staff', 'portal', 'console') and expires_at > now() and last_seen_at < now() - make_interval(mins => ${idleMinutes + 1})`);
