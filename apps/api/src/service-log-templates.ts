// Settings: Service log templates (VISIT-28, D-146). One form per service, kept
// as versions like the note templates. A service nobody changed uses the
// standard form, version 0: Services performed and Additional details.
import { Hono, type Context } from "hono";
import { desc, eq, max, sql } from "drizzle-orm";
import { auditEvents, serviceLogTemplates, vendorServices, authorizations, visits, withTenant, type Db, type Tx } from "@tendline/db";
import { CLIENT_SERVICES, STANDARD_LOG_FIELDS, VISIT_OPEN_STATUSES, type ClientService, type NoteField, type ServiceLogForm, type ServiceLogTemplatesPage, type VisitLogForm } from "@tendline/contracts";
import { sameNoteFields } from "@tendline/domain";
import { audit } from "./audit.ts";
import { type Env, fail, pgCode, zoneOf } from "./http.ts";
import { Invalid, parseServiceLogTemplate } from "./parse.ts";
import { dayOf } from "./time.ts";
import type { Row } from "./visits.ts";

const standard = (): ServiceLogForm => ({ version: 0, fields: STANDARD_LOG_FIELDS.map((f) => ({ ...f })) });

/** The newest version of a service's template; undefined while it uses the standard form. */
async function newest(tx: Tx, kind: ClientService | null) {
  if (!kind) return undefined;
  const [t] = await tx.select().from(serviceLogTemplates).where(eq(serviceLogTemplates.service, kind)).orderBy(desc(serviceLogTemplates.version)).limit(1);
  return t;
}

/** The form a service's logs are written on now. */
export async function currentLogForm(tx: Tx, kind: ClientService | null): Promise<ServiceLogForm & { id: string | null }> {
  const t = await newest(tx, kind);
  return t ? { id: t.id, version: t.version, fields: t.fields } : { id: null, ...standard() };
}

/**
 * The form one visit's log is on. Once submitted it keeps the version it was
 * submitted on, also when it is sent back; before that it takes the current one.
 */
export async function logFormOf(tx: Tx, r: Pick<Row, "v" | "serviceKind">): Promise<VisitLogForm> {
  const { version: newestVersion, fields: newestFields } = await currentLogForm(tx, r.serviceKind);
  if (r.v.serviceLogTemplateId) {
    const [t] = await tx.select().from(serviceLogTemplates).where(eq(serviceLogTemplates.id, r.v.serviceLogTemplateId));
    return { version: t!.version, fields: t!.fields, newest: newestVersion };
  }
  if (r.v.submittedAt || !(["scheduled", ...VISIT_OPEN_STATUSES] as readonly string[]).includes(r.v.status)) return { ...standard(), newest: newestVersion };
  return { version: newestVersion, fields: newestFields, newest: newestVersion };
}

/** The template a visit's log is being submitted on, written down with it. Null for the standard form. */
export async function openTemplateId(tx: Tx, visitId: string): Promise<string | null> {
  const [v] = await tx
    .select({ kept: visits.serviceLogTemplateId, submittedAt: visits.submittedAt, kind: vendorServices.kind })
    .from(visits)
    .innerJoin(authorizations, eq(authorizations.id, visits.authorizationId))
    .innerJoin(vendorServices, eq(vendorServices.id, authorizations.vendorServiceId))
    .where(eq(visits.id, visitId));
  if (!v || v.kept || v.submittedAt) return v?.kept ?? null;
  return (await newest(tx, v.kind))?.id ?? null;
}

/** The version each kind of service's template is at; 0 while it uses the standard form. */
export async function logVersions(tx: Tx): Promise<Record<ClientService, number>> {
  const rows = await tx.select({ service: serviceLogTemplates.service, version: max(serviceLogTemplates.version) }).from(serviceLogTemplates).groupBy(serviceLogTemplates.service);
  return Object.fromEntries(CLIENT_SERVICES.map((s) => [s, rows.find((r) => r.service === s)?.version ?? 0])) as Record<ClientService, number>;
}

type Found = { service: ClientService; version: number; fields: NoteField[]; saved_on: string; by_id: string | null; by_name: string | null };

async function load(tx: Tx): Promise<ServiceLogTemplatesPage> {
  const rows = await tx.execute<Found>(sql`
    select distinct on (t.service) t.service, t.version, t.fields, ${dayOf(sql`t.created_at`)} as saved_on, s.id as by_id, s.name as by_name
    from ${serviceLogTemplates} t
    left join app.staff s on s.id = t.created_by
    order by t.service, t.version desc`);
  return {
    templates: CLIENT_SERVICES.map((service) => {
      const r = rows.find((x) => x.service === service);
      return r
        ? { service, version: r.version, fields: r.fields, savedOn: r.saved_on, savedBy: r.by_id && r.by_name ? { id: r.by_id, name: r.by_name } : null }
        : { service, ...standard(), savedOn: null, savedBy: null };
    }),
  };
}

export function serviceLogTemplateRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);

  r.get("/service-log-templates", async (c) => c.json(await inTenant(c, load)));

  // A new version, the first one included. Two people saving at once: the second is told to reload.
  r.put("/service-log-templates/:service", async (c) => {
    const service = CLIENT_SERVICES.find((s) => s === c.req.param("service"));
    if (!service) return fail(c, 404, "NOT_FOUND", "No template for that service");
    const { fields } = parseServiceLogTemplate(await c.req.json().catch(() => null));
    try {
      const page = await inTenant(c, async (tx) => {
        const now = await currentLogForm(tx, service);
        if (sameNoteFields(now.fields, fields)) throw new Invalid("Nothing changed, so no new version was saved");
        const version = now.version + 1;
        const [row] = await tx.insert(serviceLogTemplates).values({ service, version, fields, createdBy: c.var.userId }).returning({ id: serviceLogTemplates.id });
        await tx.insert(auditEvents).values(audit(c, version === 1 ? "create" : "update", "service_log_template", row!.id, null, { fields: fields.map((f) => f.key), version }));
        return load(tx);
      });
      return c.json(page);
    } catch (e) {
      if (pgCode(e) === "23505") return fail(c, 400, "CHANGED", "Someone saved this template just now. Reload the page and make your change again");
      throw e;
    }
  });

  return r;
}
