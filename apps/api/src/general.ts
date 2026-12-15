// Settings: General (PLAT-07), the details the agency keeps itself; the
// part of Branding (TEN-03) that is not public: the agency's domains; and
// Website (WEB-07), the footer details no other setting holds.
import { Hono, type Context } from "hono";
import { sql } from "drizzle-orm";
import { agencySettings, auditEvents, domainsOf, forgetHome, getPublicBranding, withTenant, type Db, type Tx } from "@tendline/db";
import type { AgencyDomain, AgencyProfile, BrandingSettings, GeneralSettings, WebsiteSettings } from "@tendline/contracts";
import { audit } from "./audit.ts";
import { zoneOf, type Env } from "./http.ts";
import { CrisisLineSame, parseAgencySetup, parseBrandingColors, parseBrandingContact, parseBrandingSignIn, parseBrandingWords, parseProfile, parseServiceZips, parseWebsite, parseWebsiteAbout } from "./parse.ts";
import { imagesOf, teamOf } from "./site-images.ts";
import { blocksOf } from "./website-blocks.ts";
import { rolesOf } from "./job-openings.ts";
import { servicesOf } from "./website-services.ts";
import { testimonialsOf } from "./website-testimonials.ts";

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

/** WEB-07: the footer's own details. Also read by the public site. */
export async function websiteOf(tx: Tx): Promise<WebsiteSettings> {
  const [row] = await tx
    .select({
      publicEmail: agencySettings.publicEmail,
      phoneHours: agencySettings.phoneHours,
      tagline: agencySettings.tagline,
      bcbaCertificate: agencySettings.bcbaCertificate,
      serviceZips: agencySettings.serviceZips,
      aboutIntro: agencySettings.aboutIntro,
      aboutStory: agencySettings.aboutStory,
      aboutMission: agencySettings.aboutMission,
      aboutValues: agencySettings.aboutValues,
      aboutDifferent: agencySettings.aboutDifferent,
    })
    .from(agencySettings);
  return {
    publicEmail: row?.publicEmail ?? null,
    phoneHours: row?.phoneHours ?? null,
    tagline: row?.tagline ?? null,
    bcbaCertificate: row?.bcbaCertificate ?? null,
    images: await imagesOf(tx),
    team: await teamOf(tx),
    blocks: await blocksOf(tx),
    roles: await rolesOf(tx),
    serviceZips: row?.serviceZips ?? [],
    services: await servicesOf(tx),
    about: {
      intro: row?.aboutIntro ?? null,
      story: row?.aboutStory ?? null,
      mission: row?.aboutMission ?? null,
      values: row?.aboutValues ?? [],
      different: row?.aboutDifferent ?? [],
    },
    testimonials: await testimonialsOf(tx),
  };
}

/** One settings row per agency: made on the first change, updated after. */
async function saveSettings(c: Context<Env>, tx: Tx, changes: Partial<typeof agencySettings.$inferInsert>): Promise<void> {
  await tx
    .insert(agencySettings)
    .values({ ...changes, updatedBy: c.var.userId })
    .onConflictDoUpdate({ target: agencySettings.tenantId, set: { ...changes, updatedAt: new Date(), updatedBy: c.var.userId } });
  // The fields changed, not their values: the log is read by more people than the settings.
  await tx.insert(auditEvents).values(audit(c, "update", "agency_settings", null, null, { fields: Object.keys(changes) }));
}

/** The digits a person dials, without a leading 1: "(559) 555-0130" and "559.555.0130" are one number. */
const dialed = (phone: string | null | undefined) => {
  const d = (phone ?? "").replace(/\D/g, "");
  return d.length === 11 && d.startsWith("1") ? d.slice(1) : d;
};
const samePhone = (a: string | null | undefined, b: string | null | undefined) => dialed(a) !== "" && dialed(a) === dialed(b);

export function generalRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);

  // PLAT-07, CLIENT-04: the crisis line reaches the person on call, so it is never the office's
  // main or support phone. Each save that sets one of the three checks it against the other two.
  const phones = async (c: Context<Env>) => {
    const [brand, settings] = await Promise.all([getPublicBranding(db, c.var.host), inTenant(c, general)]);
    return { crisis: brand?.crisisLineNumber ?? null, support: brand?.supportPhone ?? null, main: settings.profile.mainPhone };
  };

  r.get("/general", async (c) => c.json(await inTenant(c, general)));

  r.get("/branding", async (c) => {
    const rows = await domainsOf(db, c.var.tenantId, { all: true });
    const body: BrandingSettings = { domains: rows.map((d) => ({ host: d.host, kind: d.kind as AgencyDomain["kind"], primary: d.is_primary, verified: d.verified })) };
    return c.json(body);
  });

  // TEN-03, TEN-04: the agency's own branding, through the platform functions of 0080. The
  // audit row names the part changed, not the values. The public /branding answer is cached
  // for a minute, so a change shows everywhere within one.
  const brandingAudit = (c: Context<Env>, part: string, fields: string[]) =>
    inTenant(c, (tx) => tx.insert(auditEvents).values(audit(c, "update", "agency_settings", null, null, { part, fields })));

  r.patch("/branding/contact", async (c) => {
    const v = parseBrandingContact(await c.req.json().catch(() => null));
    if (samePhone(v.supportPhone, (await phones(c)).crisis)) throw new CrisisLineSame("The support phone is the crisis line number. Use the office number");
    await db.execute(
      sql`select platform.set_agency_contact(${c.var.tenantId}::uuid, ${v.shortName}, ${v.supportEmail}, ${v.supportPhone}, ${v.privacyUrl}, ${v.termsUrl})`,
    );
    await brandingAudit(c, "branding", Object.keys(v));
    return c.body(null, 204);
  });

  // PLAT-01, TEN-03 (D-60): the sign-in pages' logo height and the panel's line.
  r.patch("/branding/sign-in", async (c) => {
    const v = parseBrandingSignIn(await c.req.json().catch(() => null));
    await db.execute(
      sql`select platform.set_agency_sign_in(${c.var.tenantId}::uuid, ${v.logoHeight}::integer, ${v.line?.en ?? null}, ${v.line?.es ?? null})`,
    );
    await brandingAudit(c, "sign_in", ["logoHeight", "line"]);
    return c.body(null, 204);
  });

  r.patch("/branding/colors", async (c) => {
    const v = parseBrandingColors(await c.req.json().catch(() => null));
    await db.execute(sql`select platform.set_agency_colors(${c.var.tenantId}::uuid, ${v.primary}, ${v.primaryContent}, ${v.accent})`);
    await brandingAudit(c, "branding", ["primary", "accent"]);
    return c.body(null, 204);
  });

  r.put("/branding/words", async (c) => {
    const v = parseBrandingWords(await c.req.json().catch(() => null));
    await db.execute(sql`select platform.set_agency_terminology(${c.var.tenantId}::uuid, ${JSON.stringify(v.words)}::jsonb)`);
    await brandingAudit(c, "branding", Object.keys(v.words));
    return c.body(null, 204);
  });

  r.patch("/general", async (c) => {
    const changes = parseProfile(await c.req.json().catch(() => null));
    if (changes.mainPhone && samePhone(changes.mainPhone, (await phones(c)).crisis)) throw new CrisisLineSame("The main phone is the crisis line number. Use the office number");
    const body = await inTenant(c, async (tx) => {
      await saveSettings(c, tx, changes);
      return general(tx);
    });
    return c.json(body);
  });

  // PLAT-07: the name people see, crisis line, time zone and default language. They live in the
  // platform tables, in the shared database even for an agency with its own, so the change goes
  // through platform.set_agency_setup there; the audit row goes in the agency's own database.
  r.patch("/general/setup", async (c) => {
    const input = parseAgencySetup(await c.req.json().catch(() => null));
    const now = await phones(c);
    if (samePhone(input.crisisLine, now.main) || samePhone(input.crisisLine, now.support)) {
      throw new CrisisLineSame("The crisis line can't be the office number. Use the number that reaches the person on call");
    }
    await db.execute(
      sql`select platform.set_agency_setup(${c.var.tenantId}::uuid, ${input.displayName}, ${input.crisisLine}, ${input.timeZone}, ${input.defaultLanguage})`,
    );
    forgetHome(db, c.var.tenantId);
    const body = await inTenant(c, async (tx) => {
      await tx.insert(auditEvents).values(audit(c, "update", "agency_settings", null, null, { fields: ["displayName", "crisisLine", "timeZone", "defaultLanguage"] }));
      return general(tx);
    });
    return c.json(body);
  });

  r.get("/website", async (c) => c.json(await inTenant(c, websiteOf)));

  r.patch("/website", async (c) => {
    const changes = parseWebsite(await c.req.json().catch(() => null));
    const body = await inTenant(c, async (tx) => {
      await saveSettings(c, tx, changes);
      return websiteOf(tx);
    });
    return c.json(body);
  });

  // WEB-14: the about page's parts. Send only the parts that change.
  r.patch("/website/about", async (c) => {
    const about = parseWebsiteAbout(await c.req.json().catch(() => null));
    const changes: Partial<typeof agencySettings.$inferInsert> = {};
    if (about.intro !== undefined) changes.aboutIntro = about.intro;
    if (about.story !== undefined) changes.aboutStory = about.story;
    if (about.mission !== undefined) changes.aboutMission = about.mission;
    if (about.values !== undefined) changes.aboutValues = about.values;
    if (about.different !== undefined) changes.aboutDifferent = about.different;
    const body = await inTenant(c, async (tx) => {
      await saveSettings(c, tx, changes);
      return websiteOf(tx);
    });
    return c.json(body);
  });

  // WEB-12: { serviceZips }, the whole list each time.
  r.put("/website/zips", async (c) => {
    const serviceZips = parseServiceZips(await c.req.json().catch(() => null));
    const body = await inTenant(c, async (tx) => {
      await saveSettings(c, tx, { serviceZips });
      return websiteOf(tx);
    });
    return c.json(body);
  });

  return r;
}
