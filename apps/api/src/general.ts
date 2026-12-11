// Settings: General (PLAT-07), the details the agency keeps itself, and the
// part of Branding (TEN-03) that is not public: the agency's domains.
import { Hono, type Context } from "hono";
import { sql } from "drizzle-orm";
import { agencySettings, auditEvents, withTenant, type Db, type Tx } from "@tendline/db";
import type { AgencyDomain, AgencyProfile, BrandingSettings, GeneralSettings } from "@tendline/contracts";
import { audit } from "./audit.ts";
import { zoneOf, type Env } from "./http.ts";
import { parseProfile } from "./parse.ts";

async function general(tx: Tx): Promise<GeneralSettings> {
  const [[row], [zone]] = await Promise.all([
    tx.select().from(agencySettings),
    // withTenant sets the session to the agency's time zone.
    tx.execute<{ tz: string }>(sql`select current_setting('TimeZone') as tz`),
  ]);
  const profile: AgencyProfile = {
    legalName: row?.legalName ?? null,
    mainPhone: row?.mainPhone ?? null,
    referralEmail: row?.referralEmail ?? null,
    mailingAddress: row?.mailingAddress ?? null,
  };
  return { profile, timeZone: zone!.tz };
}

export function generalRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);

  r.get("/general", async (c) => c.json(await inTenant(c, general)));

  r.get("/branding", async (c) => {
    const rows = await inTenant(c, (tx) =>
      tx.execute<{ host: string; kind: AgencyDomain["kind"]; is_primary: boolean; verified: boolean }>(sql`select * from platform.current_tenant_domains()`),
    );
    const body: BrandingSettings = { domains: rows.map((d) => ({ host: d.host, kind: d.kind, primary: d.is_primary, verified: d.verified })) };
    return c.json(body);
  });

  r.patch("/general", async (c) => {
    const changes = parseProfile(await c.req.json().catch(() => null));
    const body = await inTenant(c, async (tx) => {
      await tx
        .insert(agencySettings)
        .values({ ...changes, updatedBy: c.var.userId })
        .onConflictDoUpdate({ target: agencySettings.tenantId, set: { ...changes, updatedAt: new Date(), updatedBy: c.var.userId } });
      // The fields changed, not their values: the log is read by more people than the settings.
      await tx.insert(auditEvents).values(audit(c, "update", "agency_settings", null, null, { fields: Object.keys(changes) }));
      return general(tx);
    });
    return c.json(body);
  });

  return r;
}
