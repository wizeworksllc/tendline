// Local development only: calendar sync (CAL-01, CAL-02, D-86) switched on,
// with the test calendar offered, and two made-up people already connected to
// it: the Owner in the staff app and the consultant in the consultant app. No
// real provider and no real token: the test driver (CALENDAR_DRIVER=test) keeps
// its calendars in memory, and the worker fills them within a few minutes.
// Where the server has no calendar driver, the pages say so plainly.
import { sql } from "drizzle-orm";
import type { Db, Tx } from "../client.ts";
import { FIELD_LOGIN, OWNER_LOGIN } from "./names.ts";

/** The operator's switch for the agency (TEN-08), written as the owner: it is the platform's column, not the agency's. */
export async function switchOnCalendarSync(owner: Db, tenantId: string): Promise<void> {
  await owner.execute(sql`update platform.tenants set feature_flags = feature_flags || '{"calendar_sync": true}'::jsonb
    where id = ${tenantId} and not (feature_flags ? 'calendar_sync')`);
}

/** The agency's choice and the two connections. Returns how many people were connected now. */
export async function seedCalendarSync(tx: Tx, slug: string): Promise<number> {
  await tx.execute(sql`insert into app.agency_settings (calendar_sync_on, calendar_providers) values (true, '{test}')
    on conflict (tenant_id) do nothing`);
  await tx.execute(sql`update app.agency_settings set calendar_sync_on = true, calendar_providers = '{test}'
    where calendar_providers = '{}' and not calendar_sync_on`);
  const people = [
    { name: OWNER_LOGIN, app: "staff" },
    { name: FIELD_LOGIN, app: "field" },
  ];
  let made = 0;
  for (const [n, p] of people.entries()) {
    const rows = await tx.execute(sql`insert into app.calendar_connections (staff_id, provider, account, token_ref, app)
      select id, 'test', 'Test calendar', ${`test-dev-${slug}-${n + 1}`}, ${p.app} from app.staff where name = ${p.name} and active
      on conflict (tenant_id, staff_id) do nothing returning id`);
    made += rows.length;
  }
  return made;
}
