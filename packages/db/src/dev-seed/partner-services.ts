// D-179: made-up services that community partners pay for, each with one
// individual's authorization on it, so dev shows partner usage. Some of the
// individual's own unbilled visits move onto it. Synthetic data only.
import { isNotNull, sql } from "drizzle-orm";
import type { Tx } from "../client.ts";
import { authorizations, vendorServiceRates, vendorServices } from "../schema.ts";
import { random } from "./random.ts";

const NAMES = ["Residential behavior support", "Day program behavior support", "Staff coaching"];

/** Returns how many partner services were made; an agency that has any is left as it is. */
export async function seedPartnerServices(tx: Tx, slug: string): Promise<number> {
  const [had] = await tx.select({ id: vendorServices.id }).from(vendorServices).where(isNotNull(vendorServices.facilityId)).limit(1);
  if (had) return 0;
  const r = random(`${slug}:partner-services`);
  // One individual at each of up to three places, with an open authorization whose service has a template.
  const picks = await tx.execute<{ facility_id: string; client_id: string; auth_id: string; unit: "hour" | "15min"; kind: "crisis" | "fbs" | "consulting" | "training" }>(sql`
    select distinct on (f.name) f.id as facility_id, k.id as client_id, a.id as auth_id, s.unit, s.kind
    from app.facilities f
      join app.clients k on k.facility_id = f.id and k.status = 'active'
      join app.authorizations a on a.client_id = k.id and a.status <> 'ended' and a.end_date >= current_date
        and not exists (select 1 from app.authorizations n where n.supersedes_id = a.id)
      join app.vendor_services s on s.id = a.vendor_service_id and s.kind in ('fbs', 'consulting') and s.unit in ('hour', '15min')
    where f.active
    order by f.name, k.last_name, k.first_name, a.end_date desc
    limit 3`);
  let made = 0;
  for (const [i, p] of picks.entries()) {
    const hourCents = 4500 + r.int(0, 20) * 100;
    const [svc] = await tx
      .insert(vendorServices)
      .values({
        facilityId: p.facility_id,
        name: NAMES[i % NAMES.length]!,
        // One partner gave a vendor number; the others did not (D-179).
        vendorNumber: i === 1 ? `PV${r.int(1000, 9999)}` : null,
        serviceCode: `P${100 + i}`,
        unit: p.unit,
        kind: p.kind,
      })
      .returning({ id: vendorServices.id });
    await tx.insert(vendorServiceRates).values({
      vendorServiceId: svc!.id,
      rateCents: p.unit === "hour" ? hourCents : Math.round(hourCents / 4),
      effectiveFrom: sql<string>`(date_trunc('month', current_date) - interval '6 months')::date`,
    });
    // Units for each month: 6 to 10 hours, and a little less approved for one of them (D-178).
    const hours = 6 + r.int(0, 4);
    const units = p.unit === "hour" ? hours : hours * 4;
    const [auth] = await tx
      .insert(authorizations)
      .values({
        clientId: p.client_id,
        vendorServiceId: svc!.id,
        number: `PP${r.int(1000000, 9999999)}`,
        startDate: sql<string>`(date_trunc('month', current_date) - interval '2 months')::date`,
        endDate: sql<string>`(date_trunc('month', current_date) + interval '4 months' - interval '1 day')::date`,
        unitsAuthorized: units,
        unitsApproved: i === 0 ? Math.max(1, units - (p.unit === "hour" ? 2 : 8)) : units,
      })
      .returning({ id: authorizations.id });
    // Every third of the individual's own unbilled visits in those months now counts against the partner.
    await tx.execute(sql`
      update app.visits v set authorization_id = ${auth!.id}
      from (
        select id, row_number() over (order by scheduled_start) as n from app.visits
        where authorization_id = ${p.auth_id} and invoice_line_id is null
          and scheduled_start >= date_trunc('month', current_date) - interval '2 months'
          and scheduled_start < date_trunc('month', current_date) + interval '4 months'
      ) m
      where v.id = m.id and m.n % 3 = 0`);
    made++;
  }
  return made;
}
