// PLAT-04: the checks that make notices, run in one agency's scope with no
// person set. Each is one INSERT ... SELECT that skips a notice made before
// (the dedupe key), so running a check twice, or on two workers, makes nothing
// new. "Today" and "now" are the agency's: withTenant sets its time zone.
import { sql } from "drizzle-orm";
import { RETAINED_CLIENTS, settleReportsDue, type Tx } from "@tendline/db";
import {
  AUTH_ENDING_ALERT_DAYS,
  AUTH_UNITS_LOW_SHARE,
  CARD_FAR_SCAN_DAYS,
  CARD_FAR_SCANS,
  CREDENTIAL_ALERT_DAYS,
  REFERRAL_DUE_SOON_HOURS,
  REPORT_ALERT_DAYS,
  type NotificationKind,
} from "@tendline/contracts";

/** Active staff with any of these roles. */
const withRole = (...roles: string[]) =>
  sql`select s.id from app.staff s where s.active and s.roles && ${`{${roles.join(",")}}`}::text[]`;

/** An authorization that still runs and has no later one on file for the same client and service. */
const LIVE_AUTHORIZATION = sql`
  a.status in ('active', 'renewal_requested') and a.end_date >= current_date
  and not exists (
    select 1 from app.authorizations later
    where later.client_id = a.client_id and later.vendor_service_id = a.vendor_service_id and later.start_date > a.start_date
  )
  and exists (select 1 from app.clients k where k.id = a.client_id and k.status = 'active')`;

/** Operations, and the client's BCBA when they are active. */
const AUTHORIZATION_PEOPLE = sql`
  select o.id from (${withRole("operations")}) o
  union
  select k.bcba_id from app.clients k join app.staff b on b.id = k.bcba_id and b.active where k.id = a.client_id`;

async function insert(tx: Tx, kind: NotificationKind, query: ReturnType<typeof sql>): Promise<number> {
  const rows = await tx.execute<{ id: string }>(sql`
    insert into app.notifications (staff_id, kind, entity_id, detail, dedupe_key)
    select q.staff_id, ${kind}, q.entity_id, q.detail, q.dedupe_key from (${query}) q
    on conflict (tenant_id, staff_id, dedupe_key) do nothing
    returning id`);
  return rows.length;
}

/** AUTH-04: an authorization that ends within 30 days. */
const authorizationEnding = (tx: Tx) =>
  insert(
    tx,
    "authorization_ending",
    sql`select p.id as staff_id, a.id as entity_id, '{}'::jsonb as detail, 'authorization_ending:' || a.id as dedupe_key
        from app.authorizations a cross join lateral (${AUTHORIZATION_PEOPLE}) p(id)
        where ${LIVE_AUTHORIZATION} and a.end_date <= current_date + ${AUTH_ENDING_ALERT_DAYS}::int`,
  );

/**
 * AUTH-04: an authorization whose units left fall under the share set in contracts. D-177: units written for each
 * month are this month's, so the alert can come again the next month.
 */
const authorizationUnitsLow = (tx: Tx) =>
  insert(
    tx,
    "authorization_units_low",
    sql`select p.id as staff_id, a.id as entity_id, '{}'::jsonb as detail,
          'authorization_units_low:' || a.id || case when coalesce(r.units_period, 'month') = 'month' then ':' || m.month else '' end as dedupe_key
        from app.authorizations a cross join (select to_char(current_date, 'YYYY-MM') as month) m
        join app.vendor_services s on s.id = a.vendor_service_id left join app.regional_centers r on r.id = s.regional_center_id
        cross join lateral (${AUTHORIZATION_PEOPLE}) p(id)
        where ${LIVE_AUTHORIZATION} and a.units_authorized > 0
          and app.units_for_month(a.id, m.month) - app.units_used(a.id, m.month) < a.units_approved * ${AUTH_UNITS_LOW_SHARE}::numeric`,
  );

/**
 * STAFF-03: a credential 60 and again 30 days before it expires, to its holder and
 * to Operations. A credential replaced by a later one of the same type is done.
 */
const credentialExpiring = (tx: Tx) => {
  const [far, near] = [Math.max(...CREDENTIAL_ALERT_DAYS), Math.min(...CREDENTIAL_ALERT_DAYS)];
  return insert(
    tx,
    "credential_expiring",
    sql`select p.id as staff_id, c.id as entity_id, jsonb_build_object('days', w.days) as detail,
          'credential_expiring:' || c.id || ':' || w.days as dedupe_key
        from app.credentials c
        join app.staff holder on holder.id = c.staff_id and holder.active
        cross join lateral (select case when c.expires_on <= current_date + ${near}::int then ${near}::int else ${far}::int end as days) w
        cross join lateral (select holder.id union select o.id from (${withRole("operations")}) o) p(id)
        where c.expires_on between current_date and current_date + ${far}::int
          and not exists (
            select 1 from app.credentials later
            where later.staff_id = c.staff_id and later.credential_type_id = c.credential_type_id and later.expires_on > c.expires_on
          )`,
  );
};

/** REF-04: a new referral with under 4 hours left to answer, then one past its time. To the Owner and Operations. */
const referralDueSoon = (tx: Tx) =>
  insert(
    tx,
    "referral_due_soon",
    sql`select p.id as staff_id, r.id as entity_id, '{}'::jsonb as detail, 'referral_due_soon:' || r.id as dedupe_key
        from app.referrals r cross join (${withRole("owner", "operations")}) p
        where r.status = 'new' and r.respond_by > now() and r.respond_by <= now() + make_interval(hours => ${REFERRAL_DUE_SOON_HOURS}::int)`,
  );

const referralOverdue = (tx: Tx) =>
  insert(
    tx,
    "referral_overdue",
    sql`select p.id as staff_id, r.id as entity_id, '{}'::jsonb as detail, 'referral_overdue:' || r.id as dedupe_key
        from app.referrals r cross join (${withRole("owner", "operations")}) p
        where r.status = 'new' and r.respond_by <= now()`,
  );

/** D-117: the day of a referral's next step has come. To the person who does it, or to the Owner and Operations when it is anyone's or that person no longer works here. */
const referralNextStep = (tx: Tx) =>
  insert(
    tx,
    "referral_next_step",
    sql`select p.id as staff_id, r.id as entity_id, '{}'::jsonb as detail, 'referral_next_step:' || r.id || ':' || r.next_on as dedupe_key
        from app.referrals r cross join (${withRole("owner", "operations")}) p
        where r.next_on <= current_date
          and (r.next_staff_id = p.id or not exists (select 1 from (${withRole("owner", "operations")}) o where o.id = r.next_staff_id))`,
  );

/**
 * VISIT-02: a working card checked in outside the distance again and again may be a
 * copy of its code in use somewhere else. Operations hears once a card; a new card
 * after a replacement starts over.
 */
const cardFarScans = (tx: Tx) =>
  insert(
    tx,
    "card_far_scans",
    sql`select p.id as staff_id, k.id as entity_id, '{}'::jsonb as detail, 'card_far_scans:' || k.id as dedupe_key
        from app.cards k cross join (${withRole("operations")}) p
        where k.deactivated_at is null
          and (select count(*) from app.visits v
               where v.check_in_card_id = k.id and v.check_in_at >= now() - make_interval(days => ${CARD_FAR_SCAN_DAYS}::int)
                 and v.flags @> '[{"code": "OUTSIDE_RADIUS"}]'::jsonb) >= ${CARD_FAR_SCANS}::int`,
  );

/**
 * Q-14: a discharged client's records past their keep-until day, and not held,
 * tell the Owner once. Nothing is deleted: the Owner and counsel decide.
 */
const recordsDue = (tx: Tx) =>
  insert(
    tx,
    "records_due",
    sql`select p.id as staff_id, k.id as entity_id, '{}'::jsonb as detail, 'records_due:' || k.id as dedupe_key
        from ${RETAINED_CLIENTS} k cross join (${withRole("owner")}) p
        where k.records_hold is null and k.keep_until <= current_date`,
  );

/**
 * CONTENT-07: an item that went live in the last two days, to each active staff
 * member it is for who has not opened it yet, except the person who published it.
 * A scheduled item is told about when its time comes. Two days, as the digest,
 * so items that went live before this check existed make no notice.
 */
const contentPublished = (tx: Tx) =>
  insert(
    tx,
    "content_published",
    sql`select s.id as staff_id, i.id as entity_id, '{}'::jsonb as detail, 'content_published:' || i.id as dedupe_key
      from app.content_items i
      join app.staff s on s.active and s.roles::text[] && i.audience::text[]
        and (cardinality(i.regions) = 0 or s.region = any(i.regions))
      where i.live_version is not null and i.archived_at is null
        and i.publish_at <= now() and i.publish_at > now() - interval '2 days'
        and (i.ends_at is null or i.ends_at > now())
        and s.id is distinct from i.updated_by
        and not exists (select 1 from app.content_reads cr where cr.item_id = i.id and cr.staff_id = s.id)`,
  );

/** RPT-03: the writer of a due report and their supervisor, when active. */
const REPORT_PEOPLE = sql`
  select p.id from app.staff p
  where p.active and (p.id = s.writer_id or p.id = (select w.supervisor_id from app.staff w where w.id = s.writer_id))`;

/** A due report of a running schedule, not met, for a client who is not discharged. */
const OPEN_REPORT = sql`
  d.met_at is null and s.ended_at is null
  and exists (select 1 from app.clients k where k.id = d.client_id and k.status <> 'discharged')`;

/**
 * RPT-03 (D-69): a report 60 and again 30 days before it is due, and on each
 * day the agency added (Settings: Reports). One notice for each of those days
 * reached; the detail holds the days left. A report made with less time left
 * than a day gets that day's notice at once.
 */
const reportDue = (tx: Tx) =>
  insert(
    tx,
    "report_due",
    sql`select p.id as staff_id, d.id as entity_id, jsonb_build_object('days', d.due_on - current_date) as detail,
          'report_due:' || d.id || ':' || w.days as dedupe_key
        from app.reports_due d
        join app.report_deadlines s on s.id = d.deadline_id
        cross join lateral (
          select min(x) as days
          from unnest(${`{${REPORT_ALERT_DAYS.join(",")}}`}::int[] || coalesce((select a.report_alert_days from app.agency_settings a), '{}')) x
          where x >= d.due_on - current_date) w
        cross join lateral (${REPORT_PEOPLE}) p(id)
        where ${OPEN_REPORT} and d.due_on >= current_date and w.days is not null`,
  );

/** RPT-03: a report past its due day and not met, once. */
const reportLate = (tx: Tx) =>
  insert(
    tx,
    "report_late",
    sql`select p.id as staff_id, d.id as entity_id, '{}'::jsonb as detail, 'report_late:' || d.id as dedupe_key
        from app.reports_due d
        join app.report_deadlines s on s.id = d.deadline_id
        cross join lateral (${REPORT_PEOPLE}) p(id)
        where ${OPEN_REPORT} and d.due_on < current_date`,
  );

/**
 * PLAT-04: a warning that a later notice has replaced is marked read, so a
 * person sees one row per thing: "needs an answer within 4 hours" goes once
 * "past its answer time" arrives for the same referral and person, and a
 * credential's 60-day notice once its 30-day one arrives. The later notice
 * stays unread. Returns how many were marked.
 */
export async function retireReplaced(tx: Tx): Promise<number> {
  const rows = await tx.execute<{ id: string }>(sql`
    update app.notifications old set read_at = now()
    where old.read_at is null
      and exists (
        select 1 from app.notifications later
        where later.staff_id = old.staff_id and later.entity_id = old.entity_id and later.created_at >= old.created_at and later.id <> old.id
          and (
            (old.kind = 'referral_due_soon' and later.kind = 'referral_overdue')
            or (old.kind = 'credential_expiring' and later.kind = 'credential_expiring'
                and (later.detail->>'days')::int < (old.detail->>'days')::int)
            or (old.kind = 'report_due' and later.kind = 'report_late')
            or (old.kind = 'report_due' and later.kind = 'report_due'
                and (later.detail->>'days')::int < (old.detail->>'days')::int)
          )
      )
    returning old.id`);
  return rows.length;
}

/** Every check for one agency. Returns how many notices are new. */
export async function makeNotices(tx: Tx): Promise<number> {
  let made = 0;
  // RPT-02: a plan made final in the family portal meets its report here, before the report checks.
  await settleReportsDue(tx);
  for (const check of [authorizationEnding, authorizationUnitsLow, credentialExpiring, referralDueSoon, referralOverdue, referralNextStep, cardFarScans, recordsDue, contentPublished, reportDue, reportLate]) made += await check(tx);
  await retireReplaced(tx);
  return made;
}
