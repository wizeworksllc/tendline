// VISIT-31 (D-153), synthetic data only: a Regional Center gives the supervisor's
// work a service code of its own. Each center with Focus Based Services gets one, some
// individuals an authorization for it, and their BCBA visits in the current month:
// for some fewer than authorized, for some more, for the rest the same. Every run fills
// the month it runs in, once.
import { and, eq, inArray, sql } from "drizzle-orm";
import type { Tx } from "../client.ts";
import { approvals, authorizations, cards, clients, staff, vendorServiceRates, vendorServices, visits } from "../schema.ts";
import { servicesPerformed } from "./log-words.ts";
import { random } from "./random.ts";
import { pointNear, SLOTS } from "./visits.ts";

const CODE = "616";
/** An authorization a consultant can be booked on: not the supervisor's service. */
export const forConsultants = sql`not exists (select 1 from app.vendor_services s where s.id = ${authorizations.vendorServiceId} and s.service_code = ${CODE})`;
const MONTHLY = 4;
const MINUTES = 60;

export async function seedSupervisorVisits(tx: Tx, slug: string): Promise<number> {
  const r = random(`${slug}:supervisor-visits`);
  const regular = await tx.select().from(vendorServices).where(and(eq(vendorServices.kind, "fbs"), eq(vendorServices.serviceCode, "615"), eq(vendorServices.active, true)));
  for (const s of regular) {
    const [made] = await tx
      .insert(vendorServices)
      .values({ regionalCenterId: s.regionalCenterId, name: `${s.name}, supervisor`, kind: s.kind, vendorNumber: s.vendorNumber, serviceCode: CODE, subCode: s.subCode, unit: "hour" })
      .onConflictDoNothing()
      .returning({ id: vendorServices.id });
    if (made) await tx.insert(vendorServiceRates).values({ vendorServiceId: made.id, rateCents: 8855, effectiveFrom: "2025-01-01" });
  }
  const mine = await tx.select({ id: vendorServices.id, center: vendorServices.regionalCenterId }).from(vendorServices).where(eq(vendorServices.serviceCode, CODE));
  if (!mine.length) return 0;

  // The first time: every third individual with a supervisor, for six months from this one.
  const ids = mine.map((s) => s.id);
  const [has] = await tx.select({ id: authorizations.id }).from(authorizations).where(inArray(authorizations.vendorServiceId, ids)).limit(1);
  if (!has) {
    const people = await tx
      .select({ id: clients.id, center: clients.regionalCenterId })
      .from(clients)
      .innerJoin(staff, eq(staff.id, clients.bcbaId))
      .where(and(eq(clients.status, "active"), eq(staff.active, true), sql`'fbs' = any (${clients.services})`))
      .orderBy(clients.lastName, clients.firstName, clients.id);
    for (const [i, c] of people.entries()) {
      const service = mine.find((s) => s.center === c.center);
      if (i % 3 !== 0 || !service) continue;
      await tx.insert(authorizations).values({
        clientId: c.id,
        vendorServiceId: service.id,
        number: String(r.int(10_000_000, 99_999_999)),
        startDate: sql`date_trunc('month', current_date)::date`,
        endDate: sql`(date_trunc('month', current_date) + interval '6 months' - interval '1 day')::date`,
        unitsAuthorized: MONTHLY,
        unitsApproved: MONTHLY,
        status: "active",
      });
    }
  }

  const open = await tx.execute<{ id: string; client_id: string; staff_id: string; lat: number | null; lng: number | null; card_id: string | null }>(sql`
    select a.id, a.client_id, k.bcba_id as staff_id, k.address_lat::float8 as lat, k.address_lng::float8 as lng,
      (select c.id from ${cards} c where c.client_id = k.id and c.deactivated_at is null limit 1) as card_id
    from ${authorizations} a join ${clients} k on k.id = a.client_id join ${staff} p on p.id = k.bcba_id and p.active
    where a.vendor_service_id in (${sql.join(ids.map((id) => sql`${id}::uuid`), sql`, `)}) and a.status = 'active' and k.status = 'active'
      and current_date between a.start_date and a.end_date
      and not exists (select 1 from app.visits v where v.authorization_id = a.id and date_trunc('month', v.scheduled_start) = date_trunc('month', current_date))
    order by a.number`);
  let made = 0;
  for (const [i, a] of open.entries()) {
    if (!a.card_id || a.lat === null || a.lng === null) continue;
    // Weekdays of this month on which the individual has no other visit, with an hour the supervisor has free.
    const free = await tx.execute<{ day: string; slot: number; past: boolean }>(sql`
      select distinct on (d.day) d.day::text as day, s.slot, d.day < current_date as past
      from (select x::date as day from generate_series(date_trunc('month', current_date), date_trunc('month', current_date) + interval '1 month' - interval '1 day', interval '1 day') x) d
        cross join unnest(${sql.param(`{${SLOTS.join(",")}}`)}::int[]) s(slot)
      where extract(isodow from d.day) <= 5 and d.day <> current_date
        and not exists (select 1 from app.visits v where v.client_id = ${a.client_id} and v.status <> 'cancelled' and v.scheduled_start::date = d.day)
        and not exists (select 1 from app.visits v where v.staff_id = ${a.staff_id} and v.status <> 'cancelled'
          and v.scheduled_start < (d.day + make_interval(mins => s.slot + ${MINUTES}))::timestamptz and v.scheduled_end > (d.day + make_interval(mins => s.slot))::timestamptz)
      order by d.day, s.slot`);
    const want = Math.min(free.length, [MONTHLY - 2, MONTHLY, MONTHLY + 1, MONTHLY - 1][i % 4]!);
    let used = 0;
    for (let n = 0; n < want; n++) {
      const { day, slot, past } = free[Math.floor(((n + 0.5) * free.length) / want)]!;
      const at = (minutes: number) => sql<Date>`(${day}::date + make_interval(mins => ${minutes}::int))::timestamptz`;
      const booked = { clientId: a.client_id, staffId: a.staff_id, authorizationId: a.id, scheduledStart: at(slot), scheduledEnd: at(slot + MINUTES), locationType: "home" as const };
      made++;
      if (!past) {
        await tx.insert(visits).values(booked);
        continue;
      }
      const home = { lat: a.lat, lng: a.lng };
      const into = pointNear(r, home, r.int(5, 60));
      const out = pointNear(r, home, r.int(5, 60));
      const [v] = await tx
        .insert(visits)
        .values({
          ...booked,
          checkInAt: at(slot + 2), checkInLat: into.lat, checkInLng: into.lng, checkInAccuracyM: r.int(4, 35), checkInCardId: a.card_id, checkInMethod: "qr",
          checkOutAt: at(slot + 2 + MINUTES), checkOutLat: out.lat, checkOutLng: out.lng, checkOutAccuracyM: r.int(4, 35), checkOutCardId: a.card_id,
          deviceId: `dev-${a.staff_id.slice(0, 8)}`,
          verification: "verified",
          units: MINUTES / 60,
          status: "approved",
          submittedAt: at(slot + MINUTES + 10),
          submittedBy: a.staff_id,
          serviceLogPlace: "on_site",
          servicesPerformed: servicesPerformed(made),
        })
        .returning({ id: visits.id });
      await tx.insert(approvals).values({ visitId: v!.id, decision: "auto_approved", decidedAt: at(slot + MINUTES + 11) });
      used += MINUTES / 60;
    }
    if (used) await tx.update(authorizations).set({ unitsUsed: used }).where(eq(authorizations.id, a.id));
  }
  return made;
}
