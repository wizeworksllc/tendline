// WEB-13: the agency's own words for each service on its services page, and
// the services it offers privately, in Settings: Website. The public site reads
// them through websiteOf. A kind with no row shows the default words.
import { Hono, type Context } from "hono";
import { auditEvents, websiteServices, withTenant, type Db, type Tx } from "@tendline/db";
import { CLIENT_SERVICES, type WebsiteService } from "@tendline/contracts";
import { audit } from "./audit.ts";
import { fail, zoneOf, type Env } from "./http.ts";
import { parseWebsiteService } from "./parse.ts";

/** Every service once, in the shared order. */
export async function servicesOf(tx: Tx): Promise<WebsiteService[]> {
  const rows = await tx.select().from(websiteServices);
  const saved = new Map(rows.map((r) => [r.kind, r]));
  return CLIENT_SERVICES.map((kind) => {
    const row = saved.get(kind);
    return { kind, privatePay: row?.privatePay ?? false, summary: row?.summary ?? null, body: row?.body ?? null, steps: row?.steps ?? [] };
  });
}

export function websiteServiceRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);

  // One service: { privatePay, summary, body, steps }, the whole service each time.
  r.put("/website/services/:kind", async (c) => {
    const kind = CLIENT_SERVICES.find((k) => k === c.req.param("kind"));
    if (!kind) return fail(c, 404, "NOT_FOUND", "There is no such service");
    const input = parseWebsiteService(kind, await c.req.json().catch(() => null));
    const services = await inTenant(c, async (tx) => {
      await tx
        .insert(websiteServices)
        .values({ kind, ...input, createdBy: c.var.userId, updatedBy: c.var.userId })
        .onConflictDoUpdate({ target: [websiteServices.tenantId, websiteServices.kind], set: { ...input, updatedAt: new Date(), updatedBy: c.var.userId } });
      // Which service changed, not the words: the log is read by more people than the settings.
      await tx.insert(auditEvents).values(audit(c, "update", "website_service", null, null, { kind }));
      return servicesOf(tx);
    });
    return c.json({ services });
  });

  return r;
}
