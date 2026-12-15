// Local development only: the operator console's own records (D-32), so its
// walkthrough list and audit log have rows. Walkthroughs asked for on
// Tendline's website (MKT-07), some answered; and a few months of operator
// changes (TEN-06, TEN-10) about the seeded agencies. Needs the seeded
// operators, so dev-logins runs it after making them. Written as the owner:
// these tables are the platform's, not an agency's.
import { asc, eq, sql } from "drizzle-orm";
import type { OperatorEventAction, OperatorEventDetail } from "@tendline/contracts";
import type { Db } from "../client.ts";
import { operatorEvents, operators, tenantDomains, tenants, walkthroughRequests } from "../schema.ts";

/** Made-up agencies asking for a walkthrough: who, where, and how many days ago. */
const ASKED = [
  { name: "Lucía Serrano", email: "lserrano@sunrise-supports.example.test", phone: "(661) 555-0148", agency: "Sunrise Supports", message: "We run three day programs in Kern County and want to see how check-in works at a facility.", days: 1, answered: false },
  { name: "Marcus Washington", email: "marcus@valleypath.example.test", phone: null, agency: "Valley Path Behavioral", message: null, days: 3, answered: false },
  { name: "Gurleen Sandhu", email: "gsandhu@harvest-care.example.test", phone: "(209) 555-0163", agency: "Harvest Care Partners", message: "Can families sign plans on their phones? Most of ours read Spanish or Punjabi.", days: 8, answered: true },
  { name: "Tobias Hollis", email: "toby@northstar-aba.example.test", phone: "(818) 555-0129", agency: "Northstar ABA", message: "Interested in payroll export and mileage.", days: 15, answered: true },
] as const;

const daysAgo = (days: number, time = "10:00") => sql`(current_date - ${days}::int + ${time}::time)::timestamptz`;

/** Returns how many rows were made; an existing log or list is left as it is. */
export async function seedConsole(db: Db): Promise<number> {
  const ops = await db.select({ id: operators.id, roles: operators.roles }).from(operators).where(eq(operators.active, true)).orderBy(asc(operators.createdAt), asc(operators.email));
  const admins = ops.filter((o) => o.roles.includes("platform_admin"));
  if (admins.length < 2) return 0;
  const [a, b] = admins as [(typeof admins)[number], (typeof admins)[number]];
  const support = ops.find((o) => o.roles.includes("platform_support")) ?? b;
  let made = 0;

  const [asked] = await db.select({ id: walkthroughRequests.id }).from(walkthroughRequests).limit(1);
  if (!asked) {
    await db.insert(walkthroughRequests).values(
      ASKED.map((w) => ({
        name: w.name,
        email: w.email,
        phone: w.phone,
        agency: w.agency,
        message: w.message,
        receivedAt: daysAgo(w.days, "15:42"),
        ...(w.answered ? { answeredBy: support.id, answeredAt: daysAgo(w.days - 1, "09:10") } : {}),
      })),
    );
    made += ASKED.length;
  }

  const [logged] = await db.select({ id: operatorEvents.id }).from(operatorEvents).limit(1);
  if (logged) {
    await datesFromLog(db);
    return made;
  }
  const agencies = await db.select({ id: tenants.id, slug: tenants.slug }).from(tenants).orderBy(asc(tenants.slug));
  const rows: { at: ReturnType<typeof daysAgo>; operatorId: string; action: OperatorEventAction; tenantId: string | null; detail: OperatorEventDetail }[] = [];
  for (const [i, t] of agencies.entries()) {
    const start = 120 - i * 30;
    const domains = await db.select({ host: tenantDomains.host, kind: tenantDomains.kind }).from(tenantDomains).where(eq(tenantDomains.tenantId, t.id)).orderBy(asc(tenantDomains.kind));
    rows.push({ at: daysAgo(start, "09:30"), operatorId: a.id, action: "tenant_created", tenantId: t.id, detail: {} });
    for (const [j, d] of domains.entries()) {
      rows.push({ at: daysAgo(start, `09:${40 + j}`), operatorId: a.id, action: "domain_added", tenantId: t.id, detail: { host: d.host, domainKind: d.kind } });
      rows.push({ at: daysAgo(start - 1, `11:${10 + j}`), operatorId: a.id, action: "domain_verified", tenantId: t.id, detail: { host: d.host, domainKind: d.kind } });
    }
    rows.push({ at: daysAgo(start - 1, "14:00"), operatorId: a.id, action: "owner_invited", tenantId: t.id, detail: {} });
    rows.push({ at: daysAgo(start - 14, "08:45"), operatorId: b.id, action: "went_live", tenantId: t.id, detail: {} });
  }
  const first = agencies[0];
  if (first) {
    rows.push({ at: daysAgo(40, "13:05"), operatorId: a.id, action: "flag_changed", tenantId: first.id, detail: { flag: "nfc_cards", on: true } });
    // Support access asked for by one admin, approved by the other, then ended early.
    const ask = { requestKind: "break_glass" as const, access: "read" as const, hours: 2, ticket: "SUP-1042" };
    rows.push({ at: daysAgo(12, "10:02"), operatorId: support.id, action: "request_made", tenantId: first.id, detail: ask });
    rows.push({ at: daysAgo(12, "10:09"), operatorId: b.id, action: "request_approved", tenantId: first.id, detail: ask });
    rows.push({ at: daysAgo(12, "11:15"), operatorId: support.id, action: "access_ended", tenantId: first.id, detail: ask });
  }
  const [tested] = await db.execute<{ d: string }>(sql`select (current_date - 30)::text as d`);
  rows.push({ at: daysAgo(29, "16:20"), operatorId: b.id, action: "restore_test_logged", tenantId: null, detail: { testedOn: tested!.d, passed: true } });
  for (const w of ASKED.filter((x) => x.answered)) rows.push({ at: daysAgo(w.days - 1, "09:10"), operatorId: support.id, action: "walkthrough_answered", tenantId: null, detail: {} });
  await db.insert(operatorEvents).values(rows);
  await datesFromLog(db);
  return made + rows.length;
}

/**
 * TEN-07: the log above tells a made-up history, months back; the import made
 * each agency today and took it live today. The console shows both moments
 * ("created", "Live since"), so each agency takes them from its own log rows,
 * and an agency is never live before it was created. Runs on every seed, so a
 * database seeded before this fix is put right too.
 */
async function datesFromLog(db: Db): Promise<void> {
  await db.execute(sql`
    update platform.tenants t
       set created_at   = coalesce(e.created, t.created_at),
           went_live_at = case when t.went_live_at is null then null else greatest(coalesce(e.live, t.went_live_at), coalesce(e.created, t.created_at)) end
      from (select tenant_id,
                   min(at) filter (where action = 'tenant_created') as created,
                   min(at) filter (where action = 'went_live') as live
              from platform.operator_events
             where tenant_id is not null
             group by tenant_id) e
     where e.tenant_id = t.id`);
}
