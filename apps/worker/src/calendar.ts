// CAL-02, CAL-03 (D-86): the worker's calendar pass, every few minutes. For
// each agency with the calendar_sync switch on and staff allowed to connect,
// every connection is brought up to date (only changes reach the provider).
// Connections being removed (the person disconnected, or was made inactive)
// have Tendline's events taken back out, switch on or off. A provider's
// refusal is kept on the connection and tried again next pass; one person's
// calendar never stops the others.
import { sql } from "drizzle-orm";
import type { CalendarAdapter } from "@tendline/adapter-calendar";
import { calendarMakerFor, removeCalendarConnection, syncCalendarConnection, tenantFlags, withTenant, type Db } from "@tendline/db";
import { tenantFlagOn } from "@tendline/contracts";
import { terms } from "@tendline/i18n";

export interface CalendarPassOptions {
  calendar: CalendarAdapter;
  staffOrigin: string;
  fieldOrigin: string;
}

export interface CalendarPassResult {
  slug: string;
  synced: number;
  removed: number;
  /** Connections a provider refused this pass. */
  refused: number;
}

export async function syncCalendars(db: Db, opts: CalendarPassOptions): Promise<CalendarPassResult[]> {
  const agencies = await db.execute<{ tenant_id: string; slug: string }>(sql`select tenant_id, slug from platform.working_tenants()`);
  const results: CalendarPassResult[] = [];
  for (const a of agencies) {
    const on = tenantFlagOn(await tenantFlags(db, a.tenant_id), "calendar_sync");
    const rows = await withTenant(db, { tenantId: a.tenant_id }, (tx) =>
      tx.execute<{ id: string; provider: string; state: string; syncs: boolean }>(sql`
        select k.id, k.provider, case when p.active then k.state else 'removing' end as state,
               coalesce(s.calendar_sync_on and k.provider = any(s.calendar_providers), false) as syncs
          from app.calendar_connections k
          join app.staff p on p.id = k.staff_id
          left join app.agency_settings s on true`),
    );
    if (rows.length === 0) continue;
    const result = { slug: a.slug, synced: 0, removed: 0, refused: 0 };
    const maker = await calendarMakerFor(db, a.tenant_id, { staffOrigin: opts.staffOrigin, fieldOrigin: opts.fieldOrigin, title: (kind, lang) => terms(lang).calendarEventKind[kind] });
    for (const row of rows) {
      if (row.state === "removing") {
        // A person made inactive since the connection was made: mark it first, so their page and the count agree.
        await withTenant(db, { tenantId: a.tenant_id }, (tx) => tx.execute(sql`update app.calendar_connections set state = 'removing', problem = null where id = ${row.id} and state <> 'removing'`));
        if (await removeCalendarConnection(db, a.tenant_id, row.id, opts.calendar)) result.removed++;
        continue;
      }
      if (!on || !row.syncs || !opts.calendar.providers.includes(row.provider)) continue;
      const done = await syncCalendarConnection(db, a.tenant_id, row.id, opts.calendar, maker);
      if (done.state === "synced") result.synced++;
      if (done.state === "needs_attention") result.refused++;
    }
    results.push(result);
  }
  return results;
}
