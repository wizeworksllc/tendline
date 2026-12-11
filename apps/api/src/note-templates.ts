// Settings: Note templates (VISIT-07, PLAT-07). One template per service, kept
// as versions: a save adds a version and the old one stays for the notes
// written on it.
import { Hono, type Context } from "hono";
import { sql } from "drizzle-orm";
import { auditEvents, noteTemplates, withTenant, type Db, type Tx } from "@tendline/db";
import { CLIENT_SERVICES, type ClientService, type NoteTemplate, type NoteTemplatesPage } from "@tendline/contracts";
import { sameNoteFields } from "@tendline/domain";
import { audit } from "./audit.ts";
import { type Env, fail, pgCode, zoneOf } from "./http.ts";
import { dayOf } from "./time.ts";
import { Invalid, parseNoteTemplate } from "./parse.ts";

type Row = {
  id: string;
  service: ClientService;
  version: number;
  name: string;
  fields: NoteTemplate["fields"];
  saved_on: string;
  saved_by_id: string | null;
  saved_by_name: string | null;
};

/** The latest version of each service's template, in the services' order. */
async function load(tx: Tx): Promise<NoteTemplatesPage> {
  const rows = await tx.execute<Row>(sql`
    select distinct on (t.service) t.id, t.service, t.version, t.name, t.fields,
      ${dayOf(sql`t.created_at`)} as saved_on, s.id as saved_by_id, s.name as saved_by_name
    from ${noteTemplates} t
    left join app.staff s on s.id = t.created_by
    order by t.service, t.version desc`);
  const templates = rows
    .map((r): NoteTemplate => ({
      id: r.id,
      service: r.service,
      name: r.name,
      version: r.version,
      fields: r.fields,
      savedOn: r.saved_on,
      savedBy: r.saved_by_id && r.saved_by_name ? { id: r.saved_by_id, name: r.saved_by_name } : null,
    }))
    .sort((a, b) => CLIENT_SERVICES.indexOf(a.service) - CLIENT_SERVICES.indexOf(b.service));
  return { templates };
}

export function noteTemplateRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);
  const service = (raw: string): ClientService | null => (CLIENT_SERVICES.includes(raw as ClientService) ? (raw as ClientService) : null);

  r.get("/note-templates", async (c) => c.json(await inTenant(c, load)));

  // A service's first template.
  r.post("/note-templates", async (c) => {
    const input = parseNoteTemplate(await c.req.json().catch(() => null), true);
    try {
      const page = await inTenant(c, async (tx) => {
        const [row] = await tx
          .insert(noteTemplates)
          .values({ service: input.service!, version: 1, name: input.name, fields: input.fields, createdBy: c.var.userId })
          .returning({ id: noteTemplates.id });
        await tx.insert(auditEvents).values(audit(c, "create", "note_template", row!.id, null, { fields: input.fields.map((f) => f.key), version: 1 }));
        return load(tx);
      });
      return c.json(page, 201);
    } catch (e) {
      if (pgCode(e) === "23505") return fail(c, 400, "DUPLICATE", "This service already has a template. Change that one instead");
      throw e;
    }
  });

  // A new version. Two people saving at once: the second gets a duplicate version and is told to reload.
  r.put("/note-templates/:service", async (c) => {
    const svc = service(c.req.param("service"));
    if (!svc) return fail(c, 404, "NOT_FOUND", "No template for that service");
    const input = parseNoteTemplate(await c.req.json().catch(() => null), false);
    try {
      const page = await inTenant(c, async (tx) => {
        const current = (await load(tx)).templates.find((t) => t.service === svc);
        if (!current) return null;
        if (current.name === input.name && sameNoteFields(current.fields, input.fields)) throw new Invalid("Nothing changed, so no new version was saved");
        const version = current.version + 1;
        const [row] = await tx
          .insert(noteTemplates)
          .values({ service: svc, version, name: input.name, fields: input.fields, createdBy: c.var.userId })
          .returning({ id: noteTemplates.id });
        await tx.insert(auditEvents).values(audit(c, "update", "note_template", row!.id, null, { fields: input.fields.map((f) => f.key), version }));
        return load(tx);
      });
      return page ? c.json(page) : fail(c, 404, "NOT_FOUND", "No template for that service");
    } catch (e) {
      if (pgCode(e) === "23505") return fail(c, 400, "CHANGED", "Someone saved this template just now. Reload the page and make your change again");
      throw e;
    }
  });

  return r;
}
