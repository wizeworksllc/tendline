// Settings: the audit log (PLAT-03). Read-only: entries are never changed or
// removed, here or anywhere. Client data shows as initials only, and reading
// the log is itself an entry.
import { Hono, type Context } from "hono";
import { sql, type SQL } from "drizzle-orm";
import { auditEvents, withTenant, type Db, type Tx } from "@tendline/db";
import {
  EXPENSE_CATEGORIES, TWO_STEP_CHANGES,
  AUDIT_CUSTOM_MAX_DAYS,
  AUDIT_LOG_QUERY,
  AUDIT_RANGES,
  AUDIT_SORT_START,
  AUDIT_SORTS,
  AUDIT_VIEWS,
  listPage,
  listSize,
  listSort,
  type AuditAction,
  type AuditEntity,
  type AuditEntry,
  type AuditLog,
  type AuditVisitPart,
  type AuditRange,
  type AuditSearch,
  type AuditView,
} from "@tendline/contracts";
import { type Env, UUID, fail, zoneOf } from "./http.ts";
import { dayStart, local, split, viewerToday } from "./time.ts";

/** The actions each filter shows. */
const VIEW_ACTIONS: Record<Exclude<AuditView, "all">, AuditAction[]> = {
  view: ["view"],
  change: ["create", "update", "sign"],
  export: ["export", "share"],
  sign_in: ["sign_in", "sign_in_failed", "sign_out"],
  break_glass: ["break_glass"],
};
const BREAK_GLASS_DAYS = 30;
/** The most rows one CSV export holds. */
const EXPORT_LIMIT = 10_000;
/** A person paging and filtering the log is one read: one row per person (and client filter) per this many minutes. Every export is a row. */
const READ_WINDOW_MINUTES = 10;

const inList = (actions: readonly string[]) => sql`a.action in (${sql.join(actions.map((x) => sql`${x}`), sql`, `)})`;
/** A uuid kept in the detail, or null when the value is not one. */
const detailId = (key: string) => sql`case when a.detail->>${key} ~* '^[0-9a-f-]{36}$' then (a.detail->>${key})::uuid end`;

/** The record's own name, looked up by kind. Client data is never named here, only initials. */
const NAME = sql`case a.entity
  when 'staff' then (select s.name from app.staff s where s.id = a.entity_id)
  when 'website_team' then (select s.name from app.staff s where s.id = a.entity_id)
  when 'job_opening' then (select j.title->>'en' from app.job_openings j where j.id = a.entity_id)
  when 'hour_target' then (select s.name from app.staff s where s.id = a.entity_id)
  when 'credential' then (select s.name from app.staff s where s.id = ${detailId("staffId")})
  when 'photo' then coalesce((select s.name from app.staff s where s.id = ${detailId("staffId")}), (select f.name from app.facilities f where f.id = ${detailId("facilityId")}))
  when 'staff_document' then (select s.name from app.staff s where s.id = ${detailId("staffId")})
  when 'checklist' then (select s.name from app.staff s where s.id = ${detailId("staffId")})
  when 'facility' then (select f.name from app.facilities f where f.id = a.entity_id)
  when 'facility_session' then (select f.name from app.facility_sessions x join app.facilities f on f.id = x.facility_id where x.id = a.entity_id)
  when 'regional_center' then (select coalesce(r.short_name, r.name) from app.regional_centers r where r.id = a.entity_id)
  when 'invoice' then (select coalesce(r.short_name, r.name) from app.regional_centers r where r.id = ${detailId("center")})
  when 'vendor_service' then (select v.name from app.vendor_services v where v.id = a.entity_id)
  when 'holiday' then (select h.name from app.holidays h where h.id = a.entity_id)
  when 'place_assignment' then (select s.name from app.place_assignments p join app.staff s on s.id = p.staff_id where p.id = a.entity_id)
  when 'company_event' then (select e.title from app.company_events e where e.id = a.entity_id)
  when 'referral' then (select left(f.first_name, 1) || '.' || left(f.last_name, 1) || '.' from app.referrals f where f.id = a.entity_id)
  when 'time_off' then (select s.name from app.time_off t join app.staff s on s.id = t.staff_id where t.id = a.entity_id)
  when 'time_entry' then (select s.name from app.time_entries t join app.staff s on s.id = t.staff_id where t.id = a.entity_id)
end`;

interface Row extends Record<string, unknown> {
  id: string;
  at: string;
  actor_id: string | null;
  actor_name: string | null;
  actor_type: "staff" | "portal" | "platform" | "system";
  device_id: string | null;
  action: AuditAction;
  entity: AuditEntity;
  entity_id: string | null;
  client_id: string | null;
  initials: string | null;
  name: string | null;
  /** A family member or facility contact, by initials: who used the portal. */
  contact: string | null;
  detail: Record<string, unknown>;
}

/** The part of a visit a row is about, by the fact its route keeps. */
const VISIT_PARTS: readonly (readonly [string, AuditVisitPart])[] = [
  ["receipt", "receipt"], ["serviceLogDetails", "log"], ["serviceLog", "log"], ["serviceLogPlace", "place"], ["behavior", "behavior"], ["goals", "goals"], ["voice", "voice"], ["note", "note"],
];

function entryOut(r: Row): AuditEntry {
  const d = r.detail;
  const detail: AuditEntry["detail"] = {};
  if (typeof d.report === "string") detail.report = d.report;
  if (typeof d.list === "string") detail.list = d.list;
  if (typeof d.kind === "string") detail.kind = d.kind;
  if (Array.isArray(d.fields)) detail.fields = d.fields.filter((f): f is string => typeof f === "string");
  if (typeof d.status === "string") detail.status = d.status;
  if (typeof d.reason === "string") detail.reason = d.reason;
  if (typeof d.count === "number") detail.count = d.count;
  // TEN-10: support access from the console: who, the ticket, and until when.
  if (d.event === "started" || d.event === "ended" || d.event === "left" || d.event === "checked" || d.event === "removed" || d.event === "sent") detail.event = d.event;
  if (d.idle === true) detail.idle = true;
  const twoStep = TWO_STEP_CHANGES.find((x) => x === d.twoStep);
  if (twoStep) detail.twoStep = twoStep;
  // D-165: what changed on a visit, in the row's own facts. Codes, numbers and yes or no; never words anyone wrote.
  if (typeof d.mileage === "number") detail.miles = { now: d.mileage, was: typeof d.was === "number" ? d.was : null };
  const cents = (v: unknown) => (typeof v === "number" ? v : null);
  for (const [did, key] of [["added", "expenseAdded"], ["changed", "expenseChanged"], ["removed", "expenseRemoved"]] as const) {
    const category = EXPENSE_CATEGORIES.find((x) => x === d[key]);
    if (category) detail.expense = { did, category, cents: cents(d.amountCents) ?? 0, wasCents: did === "changed" ? cents(d.wasCents) : null };
  }
  const part = VISIT_PARTS.find(([key]) => d[key] !== undefined && d[key] !== false)?.[1];
  if (part) detail.part = part;
  if (d.decision === "reopened") detail.reopened = true;
  if (typeof d.host === "string") detail.host = d.host;
  if (typeof d.ticket === "string") detail.ticket = d.ticket;
  if (typeof d.operator === "string") detail.operator = d.operator;
  if (typeof d.until === "string") detail.until = d.until;
  // PLAT-12: whose photo it was, to open their record.
  if (typeof d.staffId === "string" && UUID.test(d.staffId)) detail.staffId = d.staffId;
  if (typeof d.facilityId === "string" && UUID.test(d.facilityId)) detail.facilityId = d.facilityId;
  return {
    id: r.id,
    at: split(r.at)!,
    actor: r.actor_id && r.actor_name ? { id: r.actor_id, name: r.actor_name } : null,
    source: r.actor_type === "platform" ? "console" : r.actor_type === "portal" ? "portal" : r.actor_type === "system" ? "system" : r.device_id ? "field" : "staff",
    action: r.action,
    entity: r.entity,
    entityId: r.entity_id,
    client: r.client_id && r.initials ? { id: r.client_id, initials: r.initials } : null,
    name: r.name,
    contact: r.contact,
    detail,
  };
}

export function auditLogRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);

  /** A custom range: both ends real dates, in order, and at most AUDIT_CUSTOM_MAX_DAYS long. A message when it is not. */
  function customRange(from: string | undefined, to: string | undefined): { from: string; to: string } | string | null {
    if (!from && !to) return null;
    const real = (d: string | undefined) => !!d && /^\d{4}-\d{2}-\d{2}$/.test(d) && new Date(`${d}T00:00:00Z`).toISOString().slice(0, 10) === d;
    if (!real(from) || !real(to)) return "Pick both dates of the range, written YYYY-MM-DD";
    if (to! < from!) return "The last day is before the first day";
    const span = (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000 + 1;
    if (span > AUDIT_CUSTOM_MAX_DAYS) return `Pick at most ${AUDIT_CUSTOM_MAX_DAYS} days`;
    return { from: from!, to: to! };
  }

  // ?view=  ?days=7|30|90 or ?from=&to=  ?staff=<id>  ?client=<id>  ?sort=<AUDIT_SORTS, - first for the other way>  ?size=10|25|50|100  ?page=  ?export=csv
  r.get("/audit", async (c) => {
    if (c.req.query("q") !== undefined) return fail(c, 400, "VALIDATION", "Send search words to POST /settings/audit/search, not in the URL");
    return read(c, Object.fromEntries(AUDIT_LOG_QUERY.map((k) => [k, c.req.query(k)])));
  });

  // PLAT-03: the same log, narrowed by words typed. A client's name stays out of the URL and every log.
  r.post("/audit/search", async (c) => {
    const raw: unknown = await c.req.json().catch(() => null);
    if (typeof raw !== "object" || raw === null) return fail(c, 400, "VALIDATION", "Send a JSON object");
    const b = raw as Record<string, unknown>;
    const pick = (k: string) => (typeof b[k] === "string" ? (b[k] as string) : undefined);
    const q = pick("q");
    return read(c, { ...Object.fromEntries(AUDIT_LOG_QUERY.map((k) => [k, pick(k)])), ...(q ? { q } : {}) });
  });

  async function read(c: Context<Env>, q: AuditSearch) {
    const range = customRange(q.from, q.to);
    if (typeof range === "string") return fail(c, 400, "VALIDATION", range);
    // The words typed, with LIKE's own wildcards taken literally.
    const words = typeof q.q === "string" ? q.q.trim().slice(0, 100) : "";
    const like = `%${words.replace(/[\\%_]/g, "\\$&")}%`;
    const view = AUDIT_VIEWS.find((v) => v === q.view) ?? "all";
    const days: AuditRange = AUDIT_RANGES.find((d) => String(d) === q.days) ?? 7;
    const staffId = q.staff && UUID.test(q.staff) ? q.staff : null;
    const clientId = q.client && UUID.test(q.client) ? q.client : null;
    const exporting = q.export === "csv";
    const page = exporting ? 1 : listPage(q.page);
    const pageSize = exporting ? EXPORT_LIMIT : listSize(q.size);
    const sort = listSort(q.sort, AUDIT_SORTS, AUDIT_SORT_START);
    const by = { when: sql`a.at`, who: sql`s.name`, action: sql`a.action::text` }[sort.key];
    // Break-glass stays in view for at least 30 days, whatever period is picked.
    const glassDays = Math.max(days, BREAK_GLASS_DAYS);

    const period = range ? sql`a.at >= ${dayStart(range.from)} and a.at < ${dayStart(range.to, 1)}` : sql`a.at >= now() - make_interval(days => ${days})`;
    // Matches the person, the action, the kind of record, the record's name, or the client's name or UCI.
    const found = words
      ? sql`(s.name ilike ${like} or a.action::text ilike ${like} or replace(a.entity::text, '_', ' ') ilike ${like} or (${NAME}) ilike ${like}
          or k.first_name ilike ${like} or k.last_name ilike ${like} or (k.first_name || ' ' || k.last_name) ilike ${like} or k.uci = ${words})`
      : null;

    const body = await inTenant(c, async (tx): Promise<AuditLog> => {
      const scope: SQL[] = [period];
      if (staffId) scope.push(sql`a.actor_id = ${staffId}`);
      if (clientId) scope.push(sql`a.client_id = ${clientId}`);
      if (found) scope.push(found);
      const where = sql.join(scope, sql` and `);
      const shown = view === "all" ? where : sql`${where} and ${inList(VIEW_ACTIONS[view])}`;

      const [[day], rows, [counts], [glass], people, [who], [whose]] = await Promise.all([
        tx.execute<{ today: string }>(sql`select ${viewerToday} as today`),
        tx.execute<Row>(sql`
          select a.id, ${local(sql`a.at`)} as at, a.actor_id, s.name as actor_name, a.actor_type, a.device_id,
            a.action, a.entity, a.entity_id, a.client_id,
            left(k.first_name, 1) || '.' || left(k.last_name, 1) || '.' as initials,
            ${NAME} as name, a.detail,
            case when a.actor_type = 'portal' then (select left(p.name, 1) || '.' || coalesce(left(substring(p.name from '\\s(\\S)\\S*$'), 1) || '.', '')
              from app.client_contacts p where p.user_id = a.actor_id order by p.archived_at nulls first limit 1) end as contact
          from ${auditEvents} a
          left join app.staff s on s.id = a.actor_id
          left join app.clients k on k.id = a.client_id
          where ${shown}
          order by ${by} ${sort.down ? sql`desc` : sql`asc`} nulls last, a.at desc, a.id
          limit ${pageSize} offset ${(page - 1) * pageSize}`),
        tx.execute<Record<AuditView, number>>(sql`
          select count(*)::int as "all",
            ${sql.join(
              (Object.keys(VIEW_ACTIONS) as Exclude<AuditView, "all">[]).map((v) => sql`count(*) filter (where ${inList(VIEW_ACTIONS[v])})::int as ${sql.identifier(v)}`),
              sql`, `,
            )}
          from ${auditEvents} a
          left join app.staff s on s.id = a.actor_id
          left join app.clients k on k.id = a.client_id
          where ${where}`),
        tx.execute<{ count: number; last: string | null }>(sql`
          select count(*)::int as count, ${local(sql`max(a.at)`)} as last
          from ${auditEvents} a where a.action = 'break_glass' and a.at >= now() - make_interval(days => ${glassDays})`),
        tx.execute<{ id: string; name: string }>(sql`
          select distinct s.id, s.name from ${auditEvents} a join app.staff s on s.id = a.actor_id
          where ${period} order by s.name`),
        staffId ? tx.execute<{ id: string; name: string }>(sql`select id, name from app.staff where id = ${staffId}`) : Promise.resolve([]),
        clientId
          ? tx.execute<{ id: string; initials: string }>(sql`select id, left(first_name, 1) || '.' || left(last_name, 1) || '.' as initials from app.clients where id = ${clientId}`)
          : Promise.resolve([]),
      ]);

      const actor = c.var.userId ? sql`actor_id = ${c.var.userId}` : sql`actor_id is null`;
      const [recent] = exporting
        ? [undefined]
        : await tx.execute<{ id: string }>(sql`
            select id from ${auditEvents}
            where entity = 'audit_log' and action = 'view' and ${actor}
              and client_id is not distinct from ${clientId}
              and at >= now() - make_interval(mins => ${READ_WINDOW_MINUTES})
            limit 1`);
      if (!recent) await tx.insert(auditEvents).values({
        actorType: c.var.userId ? "staff" : "system",
        actorId: c.var.userId,
        action: exporting ? "export" : "view",
        entity: "audit_log",
        entityId: null,
        clientId,
        detail: { list: view, ...(range ?? { days }), count: rows.length, ...(staffId ? { staffId } : {}), ...(words ? { search: true } : {}) },
      });

      return {
        today: day!.today,
        items: rows.map(entryOut),
        total: view === "all" ? counts!.all : counts![view],
        page,
        pageSize,
        view,
        days,
        range,
        searched: words !== "",
        staff: who ?? null,
        client: whose ?? null,
        counts: counts!,
        breakGlass: { days: glassDays, count: glass!.count, last: split(glass!.last) },
        people: [...people],
      };
    });
    return c.json(body);
  }

  return r;
}
