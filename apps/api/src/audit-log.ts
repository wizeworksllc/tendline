// Settings: the audit log (PLAT-03). Read-only: entries are never changed or
// removed, here or anywhere. Client data shows as initials only, and reading
// the log is itself an entry.
import { Hono, type Context } from "hono";
import { sql, type SQL } from "drizzle-orm";
import { auditEvents, withTenant, type Db, type Tx } from "@tendline/db";
import {
  AUDIT_PAGE_SIZE,
  AUDIT_RANGES,
  AUDIT_VIEWS,
  type AuditAction,
  type AuditEntity,
  type AuditEntry,
  type AuditLog,
  type AuditRange,
  type AuditView,
} from "@tendline/contracts";
import { type Env, UUID, zoneOf } from "./http.ts";
import { local, split, viewerToday } from "./time.ts";

/** The actions each filter shows. */
const VIEW_ACTIONS: Record<Exclude<AuditView, "all">, AuditAction[]> = {
  view: ["view"],
  change: ["create", "update", "sign"],
  export: ["export", "share"],
  sign_in: ["sign_in"],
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
  when 'facility' then (select f.name from app.facilities f where f.id = a.entity_id)
  when 'facility_session' then (select f.name from app.facility_sessions x join app.facilities f on f.id = x.facility_id where x.id = a.entity_id)
  when 'regional_center' then (select coalesce(r.short_name, r.name) from app.regional_centers r where r.id = a.entity_id)
  when 'invoice' then (select coalesce(r.short_name, r.name) from app.regional_centers r where r.id = ${detailId("center")})
  when 'vendor_service' then (select v.name from app.vendor_services v where v.id = a.entity_id)
  when 'holiday' then (select h.name from app.holidays h where h.id = a.entity_id)
  when 'referral' then (select left(f.first_name, 1) || '.' || left(f.last_name, 1) || '.' from app.referrals f where f.id = a.entity_id)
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
  detail: Record<string, unknown>;
}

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
  if (d.event === "started" || d.event === "ended") detail.event = d.event;
  if (typeof d.ticket === "string") detail.ticket = d.ticket;
  if (typeof d.operator === "string") detail.operator = d.operator;
  if (typeof d.until === "string") detail.until = d.until;
  return {
    id: r.id,
    at: split(r.at)!,
    actor: r.actor_id && r.actor_name ? { id: r.actor_id, name: r.actor_name } : null,
    source: r.actor_type === "platform" ? "console" : r.actor_type === "system" ? "system" : r.device_id ? "field" : "staff",
    action: r.action,
    entity: r.entity,
    entityId: r.entity_id,
    client: r.client_id && r.initials ? { id: r.client_id, initials: r.initials } : null,
    name: r.name,
    detail,
  };
}

export function auditLogRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);

  // ?view=  ?days=7|30|90  ?staff=<id>  ?client=<id>  ?page=  ?export=csv
  r.get("/audit", async (c) => {
    const q = c.req.query();
    const view = AUDIT_VIEWS.find((v) => v === q.view) ?? "all";
    const days: AuditRange = AUDIT_RANGES.find((d) => String(d) === q.days) ?? 7;
    const staffId = q.staff && UUID.test(q.staff) ? q.staff : null;
    const clientId = q.client && UUID.test(q.client) ? q.client : null;
    const exporting = q.export === "csv";
    const page = exporting ? 1 : Math.max(1, Math.min(10_000, Number.parseInt(q.page ?? "1", 10) || 1));
    const pageSize = exporting ? EXPORT_LIMIT : AUDIT_PAGE_SIZE;
    // Break-glass stays in view for at least 30 days, whatever period is picked.
    const glassDays = Math.max(days, BREAK_GLASS_DAYS);

    const body = await inTenant(c, async (tx): Promise<AuditLog> => {
      const scope: SQL[] = [sql`a.at >= now() - make_interval(days => ${days})`];
      if (staffId) scope.push(sql`a.actor_id = ${staffId}`);
      if (clientId) scope.push(sql`a.client_id = ${clientId}`);
      const where = sql.join(scope, sql` and `);
      const shown = view === "all" ? where : sql`${where} and ${inList(VIEW_ACTIONS[view])}`;

      const [[day], rows, [counts], [glass], people, [who], [whose]] = await Promise.all([
        tx.execute<{ today: string }>(sql`select ${viewerToday} as today`),
        tx.execute<Row>(sql`
          select a.id, ${local(sql`a.at`)} as at, a.actor_id, s.name as actor_name, a.actor_type, a.device_id,
            a.action, a.entity, a.entity_id, a.client_id,
            left(k.first_name, 1) || '.' || left(k.last_name, 1) || '.' as initials,
            ${NAME} as name, a.detail
          from ${auditEvents} a
          left join app.staff s on s.id = a.actor_id
          left join app.clients k on k.id = a.client_id
          where ${shown}
          order by a.at desc, a.id
          limit ${pageSize} offset ${(page - 1) * pageSize}`),
        tx.execute<Record<AuditView, number>>(sql`
          select count(*)::int as "all",
            ${sql.join(
              (Object.keys(VIEW_ACTIONS) as Exclude<AuditView, "all">[]).map((v) => sql`count(*) filter (where ${inList(VIEW_ACTIONS[v])})::int as ${sql.identifier(v)}`),
              sql`, `,
            )}
          from ${auditEvents} a where ${where}`),
        tx.execute<{ count: number; last: string | null }>(sql`
          select count(*)::int as count, ${local(sql`max(a.at)`)} as last
          from ${auditEvents} a where a.action = 'break_glass' and a.at >= now() - make_interval(days => ${glassDays})`),
        tx.execute<{ id: string; name: string }>(sql`
          select distinct s.id, s.name from ${auditEvents} a join app.staff s on s.id = a.actor_id
          where a.at >= now() - make_interval(days => ${days}) order by s.name`),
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
        detail: { list: view, days, count: rows.length, ...(staffId ? { staffId } : {}) },
      });

      return {
        today: day!.today,
        items: rows.map(entryOut),
        total: view === "all" ? counts!.all : counts![view],
        page,
        pageSize,
        view,
        days,
        staff: who ?? null,
        client: whose ?? null,
        counts: counts!,
        breakGlass: { days: glassDays, count: glass!.count, last: split(glass!.last) },
        people: [...people],
      };
    });
    return c.json(body);
  });

  return r;
}
