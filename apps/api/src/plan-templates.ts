// Settings: Plan templates (CLIENT-03, PLAT-07). One template per plan type,
// changed in place: each plan keeps its own copy of the sections, so a change
// reaches only plans started or revised after it. The first save marks the row
// as edited in the app, and the tenant import leaves it alone after that.
import { Hono, type Context } from "hono";
import { sql } from "drizzle-orm";
import { auditEvents, planTemplates, withTenant, type Db, type Tx } from "@tendline/db";
import { PLAN_TYPES, type PlanSectionTemplate, type PlanTemplateSettings, type PlanTemplatesPage, type PlanType, type SignerRole } from "@tendline/contracts";
import { cleanPlanSections, samePlanTemplate } from "@tendline/domain";
import { audit } from "./audit.ts";
import { type Env, fail, pgCode, zoneOf } from "./http.ts";
import { dayOf } from "./time.ts";
import { Invalid, parsePlanTemplate } from "./parse.ts";

type Row = {
  id: string;
  type: PlanType;
  name: string;
  name_es: string | null;
  sections: PlanSectionTemplate[];
  signer_roles: SignerRole[];
  review_months: number | null;
  saved_on: string;
  saved_by_id: string | null;
  saved_by_name: string | null;
  plans: number;
};

/** Each plan type's template, in the types' order, with how many current plans were made from it. */
async function load(tx: Tx): Promise<PlanTemplatesPage> {
  const rows = await tx.execute<Row>(sql`
    select t.id, t.type, t.name, t.name_es, t.sections, t.signer_roles, t.review_months,
      ${dayOf(sql`coalesce(t.edited_at, t.updated_at)`)} as saved_on, s.id as saved_by_id, s.name as saved_by_name,
      (select count(*)::int from app.plans p where p.type = t.type and p.status <> 'superseded') as plans
    from ${planTemplates} t
    left join app.staff s on s.id = t.edited_by`);
  const templates = rows
    .map(
      (r): PlanTemplateSettings => ({
        id: r.id,
        type: r.type,
        name: r.name,
        nameEs: r.name_es,
        sections: r.sections,
        signerRoles: r.signer_roles,
        reviewMonths: r.review_months,
        savedOn: r.saved_on,
        savedBy: r.saved_by_id && r.saved_by_name ? { id: r.saved_by_id, name: r.saved_by_name } : null,
        plans: r.plans,
      }),
    )
    .sort((a, b) => PLAN_TYPES.indexOf(a.type) - PLAN_TYPES.indexOf(b.type));
  return { templates };
}

export function planTemplateRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);
  const NOT_FOUND = "No template for that plan type";

  r.get("/plan-templates", async (c) => c.json(await inTenant(c, load)));

  // A plan type's first template.
  r.post("/plan-templates", async (c) => {
    const input = parsePlanTemplate(await c.req.json().catch(() => null), true);
    try {
      const page = await inTenant(c, async (tx) => {
        const [row] = await tx
          .insert(planTemplates)
          .values({
            type: input.type!,
            name: input.name,
            nameEs: input.nameEs,
            sections: input.sections,
            signerRoles: input.signerRoles,
            reviewMonths: input.reviewMonths,
            editedAt: sql`now()`,
            editedBy: c.var.userId,
          })
          .returning({ id: planTemplates.id });
        await tx.insert(auditEvents).values(audit(c, "create", "plan_template", row!.id, null, { kind: input.type, sections: input.sections.map((s) => s.key) }));
        return load(tx);
      });
      return c.json(page, 201);
    } catch (e) {
      if (pgCode(e) === "23505") return fail(c, 400, "DUPLICATE", "This plan type already has a template. Change that one instead");
      throw e;
    }
  });

  r.put("/plan-templates/:type", async (c) => {
    const type = PLAN_TYPES.find((t) => t === c.req.param("type"));
    if (!type) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const input = parsePlanTemplate(await c.req.json().catch(() => null), false);
    const page = await inTenant(c, async (tx) => {
      const current = (await load(tx)).templates.find((t) => t.type === type);
      if (!current) return null;
      // A section that keeps its key keeps its kind: plans already hold answers in it.
      let sections: PlanSectionTemplate[];
      try {
        sections = cleanPlanSections(input.sections, current.sections);
      } catch (e) {
        throw new Invalid((e as Error).message);
      }
      if (samePlanTemplate(current, { ...input, sections })) throw new Invalid("Nothing changed, so nothing was saved");
      await tx
        .update(planTemplates)
        .set({
          name: input.name,
          nameEs: input.nameEs,
          sections,
          signerRoles: input.signerRoles,
          reviewMonths: input.reviewMonths,
          updatedAt: sql`now()`,
          editedAt: sql`now()`,
          editedBy: c.var.userId,
        })
        .where(sql`${planTemplates.type} = ${type}`);
      const removed = current.sections.filter((s) => !sections.some((n) => n.key === s.key)).map((s) => s.key);
      await tx
        .insert(auditEvents)
        .values(audit(c, "update", "plan_template", current.id, null, { kind: type, sections: sections.map((s) => s.key), removed, signerRoles: input.signerRoles, reviewMonths: input.reviewMonths }));
      return load(tx);
    });
    return page ? c.json(page) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  return r;
}
