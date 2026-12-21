// PLAT-04: the signed-in person's notices. A notice row holds only its kind and
// the record it is about; the subject is read here, at the time of reading, with
// what this person may see. CLIENT-01: a client (or a referral's person) is
// named in full for an Owner or Operations, or for the client's own BCBA or
// team member, and by initials for anyone else, as on Today. The email and
// push about new notices name nobody. A record the person can no longer see,
// or that is gone, gives a null subject.
import { Hono, type Context } from "hono";
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { notifications, withTenant, type Db, type Tx } from "@tendline/db";
import { NOTIFICATION_PAGE_SIZE, type ClientService, type Notification, type NotificationKind, type NotificationList } from "@tendline/contracts";
import { type Env, fail, UUID, zoneOf } from "./http.ts";
import { local, split } from "./time.ts";

type Row = {
  id: string;
  kind: NotificationKind;
  at: string;
  read: boolean;
  entity_id: string;
  days: number | null;
  client_id: string | null;
  /** The client or referral person, already in full or as initials (CLIENT-01). */
  person: string | null;
  service: ClientService | null;
  credential: string | null;
  holder_id: string | null;
  holder: string | null;
  content_title: string | null;
  /** TASK-01, TASK-03: a staff name only: who gave the task, or whose task is overdue or has a new day. Never the task's words or client. */
  task_person: string | null;
  question_person: string | null;
  incident_person: string | null;
  course_title: string | null;
};

/** Where a notice opens, and its subject in a few words. */
function shape(r: Row, me: string): Notification {
  const base = { id: r.id, kind: r.kind, at: split(r.at)!, read: r.read, days: r.days, service: null };
  switch (r.kind) {
    case "authorization_ending":
    case "authorization_units_low":
      return { ...base, href: r.client_id ? `/clients/${r.client_id}/authorizations` : "/reports/authorizations", subject: r.person, service: r.person ? r.service : null };
    case "credential_expiring":
      return {
        ...base,
        href: r.holder_id ? `/staff/${r.holder_id}` : "/reports/credentials",
        subject: r.credential ? (r.holder_id && r.holder_id !== me && r.holder ? `${r.credential} · ${r.holder}` : r.credential) : null,
      };
    case "referral_due_soon":
    case "referral_overdue":
    case "referral_next_step":
      return { ...base, href: `/referrals/${r.entity_id}`, subject: r.person, service: r.person ? r.service : null };
    case "visit_sent_back":
    case "card_inactive_scan":
      return { ...base, href: `/visits/${r.entity_id}`, subject: r.person };
    case "card_far_scans":
    case "card_reprint_needed":
      return { ...base, href: r.client_id ? `/individuals/${r.client_id}/visit-code` : "/individuals", subject: r.person };
    case "records_due":
      return { ...base, href: "/settings/record-retention", subject: r.person };
    case "content_reminder":
    case "content_published":
      return { ...base, href: `/library/${r.entity_id}`, subject: r.content_title };
    case "task_assigned":
    case "task_overdue":
    case "task_moved":
      return { ...base, href: `/tasks/${r.entity_id}`, subject: r.task_person };
    // RPT-03: the client's plans, where the report is written and its schedule kept.
    case "report_due":
    case "report_late":
      return { ...base, href: r.client_id ? `/individuals/${r.client_id}/plans` : "/reports/deadlines", subject: r.person };
    case "question_asked":
    case "question_answered":
      return { ...base, href: `/library/questions/${r.entity_id}`, subject: r.question_person };
    case "time_sent_back":
      // TIME-03: the person's own time; the reason is on the entry.
      return { ...base, href: "/time", subject: null };
    case "incident_reported":
    case "incident_reviewed":
      return { ...base, href: `/incidents/${r.entity_id}`, subject: r.incident_person };
    case "time_off_approved":
    case "time_off_declined":
      // PTO-02: the person's own request; the reason is on it.
      return { ...base, href: "/time-off", subject: null };
    case "course_given":
      // LMS-10: the person's own course. The consultant app has its own page for it.
      return { ...base, href: `/my-training/${r.entity_id}`, subject: r.course_title };
    case "message_received":
      // MSG-02: that a message came, never who wrote it or what it says.
      return { ...base, href: `/conversations/${r.entity_id}`, subject: null };
  }
}

/** CLIENT-01: whether the reader sees every client by full name (an Owner or Operations). */
export const seesAllNames = (roles: readonly string[]) => roles.includes("owner") || roles.includes("operations");

export async function notificationList(tx: Tx, me: string, allNames: boolean): Promise<NotificationList> {
  const rows = await tx.execute<Row>(sql`
    select n.id, n.kind, ${local(sql`n.created_at`)} as at, n.read_at is not null as read, n.entity_id,
      (n.detail->>'days')::int as days,
      p.client_id,
      case
        when p.first_name is null then null
        when ${allNames}::boolean or (p.client_id is not null and (
          p.bcba_id = ${me}
          or exists (select 1 from app.client_team ct where ct.client_id = p.client_id and ct.staff_id = ${me} and ct.ended_on is null)))
          then p.last_name || ', ' || p.first_name
        else left(p.first_name, 1) || '.' || left(p.last_name, 1) || '.'
      end as person,
      coalesce(vs.kind, r.service) as service,
      cty.name as credential, cs.id as holder_id, cs.name as holder,
      (select v.title_en from app.content_items ci join app.content_versions v on v.item_id = ci.id and v.version = ci.live_version
        where n.kind in ('content_reminder', 'content_published') and ci.id = n.entity_id and ci.archived_at is null) as content_title,
      (select case when n.kind = 'task_assigned' then coalesce(tm.name, ta.name) else ta.name end
        from app.tasks tk join app.staff ta on ta.id = tk.assignee_id left join app.staff tm on tm.id = tk.created_by
        where n.kind in ('task_assigned', 'task_overdue', 'task_moved') and tk.id = n.entity_id) as task_person,
      (select case when n.kind = 'question_asked' then qa.name else qb.name end
        from app.office_questions q join app.staff qa on qa.id = q.asked_by left join app.staff qb on qb.id = q.answered_by
        where n.kind in ('question_asked', 'question_answered') and q.id = n.entity_id) as question_person,
      (select case when n.kind = 'incident_reported' then ir.name else iv.name end
        from app.incidents i join app.staff ir on ir.id = i.reported_by left join app.staff iv on iv.id = i.reviewed_by
        where n.kind in ('incident_reported', 'incident_reviewed') and i.id = n.entity_id) as incident_person,
      (select k.title ->> 'en' from app.course_enrollments e join app.courses k on k.id = e.course_id and k.archived_at is null
        where n.kind = 'course_given' and e.id = n.entity_id and e.ended_at is null) as course_title
    from app.notifications n
    left join app.authorizations a on n.kind in ('authorization_ending', 'authorization_units_low') and a.id = n.entity_id
    left join app.clients ac on ac.id = a.client_id
    left join app.vendor_services vs on vs.id = a.vendor_service_id
    left join app.credentials c on n.kind = 'credential_expiring' and c.id = n.entity_id
    left join app.credential_types cty on cty.id = c.credential_type_id
    left join app.staff cs on cs.id = c.staff_id
    left join app.referrals r on n.kind in ('referral_due_soon', 'referral_overdue', 'referral_next_step') and r.id = n.entity_id
    left join app.visits v on n.kind in ('visit_sent_back', 'card_inactive_scan', 'card_reprint_needed') and v.id = n.entity_id
    left join app.clients vc on vc.id = v.client_id
    left join app.cards k on n.kind = 'card_far_scans' and k.id = n.entity_id
    left join app.clients kc on kc.id = k.client_id
    left join app.clients dc on n.kind = 'records_due' and dc.id = n.entity_id
    left join app.reports_due rd on n.kind in ('report_due', 'report_late') and rd.id = n.entity_id
    left join app.clients rc on rc.id = rd.client_id
    cross join lateral (select
        coalesce(ac.id, vc.id, kc.id, dc.id, rc.id) as client_id,
        coalesce(ac.bcba_id, vc.bcba_id, kc.bcba_id, dc.bcba_id, rc.bcba_id) as bcba_id,
        coalesce(ac.first_name, vc.first_name, kc.first_name, dc.first_name, rc.first_name, r.first_name) as first_name,
        coalesce(ac.last_name, vc.last_name, kc.last_name, dc.last_name, rc.last_name, r.last_name) as last_name) p
    where n.staff_id = ${me}
    order by n.created_at desc, n.id
    limit ${NOTIFICATION_PAGE_SIZE}`);
  const [unread] = await tx.execute<{ n: number }>(sql`select count(*)::int as n from app.notifications where staff_id = ${me} and read_at is null`);
  return { unread: unread!.n, items: rows.map((r) => shape(r, me)) };
}

export function notificationRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) =>
    withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);

  r.get("/me/notifications", async (c) => {
    const me = c.var.userId;
    if (!me) return c.json({ unread: 0, items: [] } satisfies NotificationList);
    return c.json(await inTenant(c, (tx) => notificationList(tx, me, seesAllNames(c.var.roles))));
  });

  // POST /me/notifications/read  { ids?: string[] }: those notices, or every unread one, marked read.
  r.post("/me/notifications/read", async (c) => {
    const me = c.var.userId;
    if (!me) return fail(c, 400, "VALIDATION", "Sign in to mark notices read");
    const body = (await c.req.json().catch(() => ({}))) as { ids?: unknown };
    const ids = Array.isArray(body.ids) ? body.ids.filter((v): v is string => typeof v === "string" && UUID.test(v)).slice(0, NOTIFICATION_PAGE_SIZE) : null;
    if (Array.isArray(body.ids) && !ids?.length) return fail(c, 400, "VALIDATION", "Name the notices to mark read");
    return c.json(
      await inTenant(c, async (tx) => {
        const mine = and(eq(notifications.staffId, me), isNull(notifications.readAt));
        await tx.update(notifications).set({ readAt: new Date() }).where(ids ? and(mine, inArray(notifications.id, ids)) : mine);
        return notificationList(tx, me, seesAllNames(c.var.roles));
      }),
    );
  });

  return r;
}
