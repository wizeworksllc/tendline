// GOAL-06 (D-87), local development and dev only: done visits for the portal's
// family login, so each goal chart shows a trend and not two dots. Synthetic only.
import { and, eq, isNull, ne, sql } from "drizzle-orm";
import { goalValue, unitsFor } from "@tendline/domain";
import type { Tx } from "../client.ts";
import { approvals, authorizations, cards, clientContacts, clients, goals, vendorServices, visitGoalData, visits } from "../schema.ts";
import { goalDataFor } from "./clinical.ts";
import { writeNotes } from "./notes.ts";
import { servicesPerformed } from "./log-words.ts";
import { random, type Random } from "./random.ts";
import { pointNear, SLOTS } from "./visits.ts";

/** Visits with goal data a family's chart has at least, when the authorization has room for them. */
export const CHART_VISITS = 10;

/** The client's last done visit: the new ones are like it. */
interface Model {
  staff_id: string;
  authorization_id: string;
  minutes: number;
}

/** Weekdays from the first visit with goal data to yesterday, inside the authorization, when the client has no visit and the consultant is not off. */
async function freeDays(tx: Tx, clientId: string, m: Model): Promise<string[]> {
  const rows = await tx.execute<{ day: string }>(sql`
    select d::date::text as day
    from app.authorizations a,
      generate_series(
        greatest(a.start_date, (select min(v.check_in_at)::date from app.visits v join app.visit_goal_data g on g.visit_id = v.id where v.client_id = ${clientId}))::timestamp,
        least(a.end_date, current_date - 1)::timestamp, interval '1 day') d
    where a.id = ${m.authorization_id} and extract(isodow from d) < 6
      and not exists (select 1 from app.visits v where v.client_id = ${clientId} and v.scheduled_start::date = d::date)
      and not exists (select 1 from app.time_off o where o.staff_id = ${m.staff_id} and o.status = 'approved' and d::date between o.first_day and o.last_day)
    order by d`);
  return rows.map((r) => r.day);
}

/** Up to `count` of the days, spread from the first to the last. */
const spread = <T>(days: T[], count: number): T[] =>
  days.length <= count ? days : Array.from({ length: count }, (_, i) => days[Math.round((i * (days.length - 1)) / Math.max(1, count - 1))]!);

/** The first start time that day, in minutes after midnight, with nothing else of the consultant's on it. */
async function freeSlot(tx: Tx, staffId: string, day: string, minutes: number): Promise<number | undefined> {
  const busy = await tx.execute<{ from: number; to: number }>(sql`
    select (extract(epoch from x.s::time) / 60)::int as from, (extract(epoch from x.e::time) / 60)::int as to
    from (
      select scheduled_start as s, greatest(scheduled_end, check_out_at) as e from app.visits where staff_id = ${staffId} and status not in ('cancelled', 'missed')
      union all select scheduled_start, greatest(scheduled_end, check_out_at) from app.facility_sessions where staff_id = ${staffId} and status <> 'cancelled'
    ) x where x.s::date = ${day}::date`);
  return SLOTS.find((from) => busy.every((b) => from + minutes + 15 <= b.from || from >= b.to + 15));
}

/** Each active goal's data on the new visits: from the value before to the value after, or near the target, with some noise. */
async function addGoalData(tx: Tx, r: Random, goal: typeof goals.$inferSelect, made: { id: string; day: string; minutes: number }[]): Promise<void> {

   const had = await tx.execute<{ day: string; minutes: number; count: number; seconds: number; correct: number; incorrect: number }>(sql`
    select v.check_in_at::date::text as day, (extract(epoch from (v.check_out_at - v.check_in_at)) / 60)::int as minutes, d.count, d.seconds, d.correct, d.incorrect
    from app.visit_goal_data d join app.visits v on v.id = d.visit_id
    where d.goal_id = ${goal.id} and v.check_out_at is not null and v.status not in ('cancelled', 'missed') order by v.check_in_at`);
  const known = had.flatMap((h) => {
    const v = goalValue(goal.method, h, h.minutes);
    return v ? [{ day: h.day, value: v.value }] : [];
  });
  for (const v of made) {
    const before = known.findLast((k) => k.day <= v.day);
    const after = known.find((k) => k.day > v.day);
    const from = before?.value ?? after?.value ?? goal.target / 2;
    const to = after?.value ?? goal.target;
    const gap = made.filter((x) => (!before || x.day >= before.day) && (!after || x.day < after.day));
    const along = (gap.indexOf(v) + 1) / (gap.length + 1);
    const value = Math.max(0, from + (to - from) * along + (r.next() - 0.5) * Math.abs(to - from) * 0.4);
    await tx.insert(visitGoalData).values({ visitId: v.id, goalId: goal.id, ...goalDataFor(r, goal.method, value, v.minutes) });
  }
}

/**
 * Gives each active client of this family contact CHART_VISITS visits with goal
 * data: verified, submitted and approved visits like their last one, most with a note,
 * on weekdays they had none. Returns how many it made; 0 once the charts are full.
 */
export async function fillFamilyCharts(tx: Tx, slug: string, email: string): Promise<number> {
  const r = random(`${slug}:family-charts`);
  const mine = await tx
    .selectDistinct({ id: clients.id, lat: clients.addressLat, lng: clients.addressLng })
    .from(clientContacts)
    .innerJoin(clients, eq(clients.id, clientContacts.clientId))
    .where(and(eq(clientContacts.email, email), isNull(clientContacts.archivedAt), ne(clientContacts.relationship, "facility"), eq(clients.status, "active")));
  let total = 0;
  for (const c of mine) {
    const list = await tx.select().from(goals).where(and(eq(goals.clientId, c.id), eq(goals.status, "active")));
    const service = list[0]?.service;
    if (!service || c.lat === null || c.lng === null) continue;
    const charted = list.filter((g) => g.service === service);
    const [model] = await tx.execute<Model & Record<string, unknown>>(sql`
      select v.staff_id, v.authorization_id, (extract(epoch from (v.scheduled_end - v.scheduled_start)) / 60)::int as minutes
      from app.visits v join app.authorizations a on a.id = v.authorization_id join app.vendor_services s on s.id = a.vendor_service_id join app.staff p on p.id = v.staff_id
      where v.client_id = ${c.id} and s.kind = ${service} and p.active and v.check_out_at is not null and v.status not in ('cancelled', 'missed')
        and exists (select 1 from app.visit_goal_data d where d.visit_id = v.id)
      order by v.check_in_at desc limit 1`);
    if (!model) continue;
    const [has] = await tx.execute<{ n: number }>(sql`
      select count(distinct d.visit_id)::int as n from app.visit_goal_data d join app.goals g on g.id = d.goal_id where g.client_id = ${c.id} and g.service = ${service}`);
    const need = CHART_VISITS - has!.n;
    if (need <= 0) continue;
    const [auth] = await tx
      .select({ limit: authorizations.unitsAuthorized, used: authorizations.unitsUsed, unit: vendorServices.unit })
      .from(authorizations)
      .innerJoin(vendorServices, eq(vendorServices.id, authorizations.vendorServiceId))
      .where(eq(authorizations.id, model.authorization_id));
    const [card] = await tx.select({ id: cards.id }).from(cards).where(and(eq(cards.clientId, c.id), isNull(cards.deactivatedAt))).limit(1);
    if (!card) continue;
    const home = { lat: c.lat, lng: c.lng };
    const at = (day: string, minutes: number) => sql`(${day}::date + make_interval(mins => ${minutes}::int))::timestamptz`;
    let used = auth!.used;
    // D-177: units for each month are a limit in each month; units for all the dates, one limit.
    const [centerOf] = await tx.execute<{ period: string }>(sql`
      select r.units_period as period from app.authorizations a join app.vendor_services s on s.id = a.vendor_service_id
        join app.regional_centers r on r.id = s.regional_center_id where a.id = ${model.authorization_id}`);
    const period = centerOf!.period;
    const keyOf = (day: string) => (period === "month" ? day.slice(0, 7) : "total");
    const usedTo = new Map<string, number>();
    const usedIn = async (day: string) =>
      usedTo.get(keyOf(day)) ?? Number((await tx.execute<{ n: string }>(sql`select app.units_used(${model.authorization_id}, ${day.slice(0, 7)}) as n`))[0]!.n);
    // A month is full once the longest visit would not fit, so a second run finds no room either.
    const longest = unitsFor(model.minutes + 5, auth!.unit);
    const made: { id: string; day: string; minutes: number }[] = [];
    const open: { day: string; slot: number }[] = [];
    for (const day of await freeDays(tx, c.id, model)) {
      const slot = await freeSlot(tx, model.staff_id, day, model.minutes);
      if (slot !== undefined) open.push({ day, slot });
    }
    // The days spread from first to last first, then the rest, until the chart is full or no month has room.
    const first = spread(open, need);
    for (const { day, slot } of [...first, ...open.filter((o) => !first.includes(o))]) {
      if (made.length >= need) break;
      const had = await usedIn(day);
      if (had + longest > auth!.limit) continue;
      const late = r.int(-5, 8);
      const minutes = model.minutes + r.int(-10, 5);
      const units = unitsFor(minutes, auth!.unit);
      usedTo.set(keyOf(day), had + units);
      used += units;
      const into = pointNear(r, home, r.int(5, 60));
      const out = pointNear(r, home, r.int(5, 60));
      const [v] = await tx
        .insert(visits)
        .values({
          clientId: c.id,
          staffId: model.staff_id,
          authorizationId: model.authorization_id,
          scheduledStart: at(day, slot),
          scheduledEnd: at(day, slot + model.minutes),
          checkInAt: at(day, slot + late),
          checkInLat: into.lat,
          checkInLng: into.lng,
          checkInAccuracyM: r.int(4, 35),
          checkInCardId: card.id,
          checkInMethod: "qr",
          checkOutAt: at(day, slot + late + minutes),
          checkOutLat: out.lat,
          checkOutLng: out.lng,
          checkOutAccuracyM: r.int(4, 35),
          checkOutCardId: card.id,
          deviceId: `dev-${model.staff_id.slice(0, 8)}`,
          verification: "verified",
          units,
          status: "approved",
          // D-128: the consultant submitted it a few minutes after check-out.
          submittedAt: at(day, slot + late + minutes + 5),
          submittedBy: model.staff_id,
          serviceLogPlace: "on_site",
          servicesPerformed: servicesPerformed(made.length),
        })
        .returning({ id: visits.id });
      made.push({ id: v!.id, day, minutes });
      await tx.insert(approvals).values({ visitId: v!.id, decision: "auto_approved", decidedAt: at(day, slot + late + minutes + 6) });
    }
    if (!made.length) continue;
    for (const g of charted) await addGoalData(tx, r, g, made);
    await writeNotes(tx, r, made.map((v) => v.id));
    await tx.update(authorizations).set({ unitsUsed: used }).where(eq(authorizations.id, model.authorization_id));
    total += made.length;
  }
  return total;
}
