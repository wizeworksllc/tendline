// PLAT-01 automatic logoff (hipaa-compliance.md): a web session that has gone
// longer than the idle limit without use is ended. Use is any request the
// person's screens make, and the "still here" call their browser makes while
// they type or move the mouse. Writes at most every 5 seconds per session.
import { sql } from "drizzle-orm";
import type { Db } from "./client.ts";

/**
 * True when the session is still in use, and marks it used now. False when it
 * was idle too long. An idle session is never used again: it stays idle, and it
 * expires within 2 minutes. Until then every request with it gets the same
 * answer, so the page and its layout, asking at once, both say why.
 */
export async function sessionInUse(db: Db, sessionId: string, idleMinutes: number): Promise<boolean> {
  const [row] = await db.execute<{ live: boolean }>(sql`
    with cur as (
      select id, last_seen_at >= now() - make_interval(mins => ${idleMinutes}) as live, last_seen_at
      from auth.session where id = ${sessionId}::uuid
    ), used as (
      update auth.session s set last_seen_at = now()
      from cur where s.id = cur.id and cur.live and cur.last_seen_at < now() - interval '5 seconds'
      returning s.id
    )
    select live from cur`);
  if (row?.live) return true;
  await db.execute(sql`update auth.session set expires_at = least(expires_at, now() + interval '2 minutes') where id = ${sessionId}::uuid`);
  return false;
}
