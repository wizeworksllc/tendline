// REL-06, REL-17 (D-115): the console's Releases: every version and what
// changed in it, the changes not in a release yet, and the notes emailed to an
// agency before a release reaches it. No client data anywhere in it.
import { sql } from "drizzle-orm";
import type { Tx } from "@tendline/db";
import { TENDLINE_ENVIRONMENTS, type PlatformRelease, type PlatformReleases, type ReleaseNotesSent } from "@tendline/contracts";
import type { Releases } from "@tendline/releases";

export async function platformReleases(tx: Tx, releases: Releases, environment: string | undefined): Promise<PlatformReleases> {
  const rows = await tx.execute<{ version: string; tenant_id: string; slug: string; tenant: string; email: string; at: Date | string; by: string }>(sql`
    select s.version, s.tenant_id, t.slug, t.name as tenant, s.email, s.sent_at as at, o.name as by
    from platform.release_note_sends s
    join platform.tenants t on t.id = s.tenant_id
    join platform.operators o on o.id = s.sent_by
    order by s.sent_at desc`);
  const sentOf = (version: string): ReleaseNotesSent[] =>
    rows.filter((r) => r.version === version).map((r) => ({ tenant: { id: r.tenant_id, slug: r.slug, name: r.tenant }, email: r.email, at: new Date(r.at).toISOString(), by: r.by }));
  // Notes that wait are in this build too, so while there are any, what runs here is ahead of the newest release.
  const waiting: PlatformRelease[] = releases.next.length ? [{ version: null, date: null, running: true, notes: releases.next, sent: [] }] : [];
  return {
    environment: TENDLINE_ENVIRONMENTS.find((e) => e === environment) ?? null,
    items: [...waiting, ...releases.released.map((r, i) => ({ ...r, running: !waiting.length && i === 0, sent: sentOf(r.version) }))],
  };
}
