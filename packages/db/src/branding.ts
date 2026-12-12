import { and, asc, eq, isNotNull, sql } from "drizzle-orm";
import type { Db } from "./client.ts";
import { agencySettings, clientContacts } from "./schema.ts";
import { normalizeHost, resolveTenant, withTenant } from "./tenant.ts";

// A type alias, not an interface, so it satisfies execute()'s Record row bound.
export type PublicBranding = {
  tenantSlug: string;
  domainKind: "app" | "field" | "portal" | "website" | "card";
  defaultLanguage: "en" | "es";
  displayName: string;
  shortName: string | null;
  /** A Silica UI Theme object: { name, tokens, dark?, fonts? }. */
  theme: Record<string, unknown>;
  logoLight: string | null;
  logoDark: string | null;
  mark: string | null;
  supportEmail: string | null;
  supportPhone: string | null;
  crisisLineNumber: string | null;
  privacyUrl: string | null;
  termsUrl: string | null;
  terminology: Record<string, { en: string; es: string }>;
};

/** Public branding for a host (TEN-03), or null: answer 404. Never client data. */
export async function getPublicBranding(db: Db, host: string): Promise<PublicBranding | null> {
  const [row] = await db.execute<PublicBranding>(sql`
    select tenant_slug        as "tenantSlug",
           domain_kind        as "domainKind",
           default_language   as "defaultLanguage",
           display_name       as "displayName",
           short_name         as "shortName",
           theme,
           logo_light         as "logoLight",
           logo_dark          as "logoDark",
           mark,
           support_email      as "supportEmail",
           support_phone      as "supportPhone",
           crisis_line_number as "crisisLineNumber",
           privacy_url        as "privacyUrl",
           terms_url          as "termsUrl",
           terminology
      from platform.public_branding(${normalizeHost(host)})`);
  return row ?? null;
}

/** TEN-06: the name and language of a suspended agency at this host, or null. Nothing else about it is served. */
export async function getPausedAgency(db: Db, host: string): Promise<{ displayName: string; defaultLanguage: string } | null> {
  const [row] = await db.execute<{ displayName: string; defaultLanguage: string }>(sql`
    select display_name as "displayName", default_language as "defaultLanguage" from platform.paused_agency(${normalizeHost(host)})`);
  return row ?? null;
}

/** PLAT-10: the agency as its emails show it (D-38): its branding and the details from Settings > General. */
export type MailBranding = PublicBranding & { tenantId: string; mainPhone: string | null; mailingAddress: string | null };

/** The agency at this host, for an email, or null when no agency answers there. */
export async function getMailBranding(db: Db, host: string): Promise<MailBranding | null> {
  const [branding, tenant] = await Promise.all([getPublicBranding(db, host), resolveTenant(db, host)]);
  if (!branding || !tenant) return null;
  const [s] = await withTenant(db, { tenantId: tenant.tenantId }, (tx) =>
    tx.select({ mainPhone: agencySettings.mainPhone, mailingAddress: agencySettings.mailingAddress }).from(agencySettings),
  );
  return { ...branding, tenantId: tenant.tenantId, mainPhone: s?.mainPhone ?? null, mailingAddress: s?.mailingAddress ?? null };
}

/**
 * The language a portal contact reads in, for mail sent to their sign-in
 * address: English or Spanish, or null for another language or no contact
 * (the agency's default is used then).
 */
export async function portalContactLanguage(db: Db, tenantId: string, email: string): Promise<"en" | "es" | null> {
  const [row] = await withTenant(db, { tenantId }, (tx) =>
    tx
      .select({ language: clientContacts.language })
      .from(clientContacts)
      .where(and(isNotNull(clientContacts.userId), eq(sql`lower(${clientContacts.email})`, email.trim().toLowerCase())))
      .orderBy(asc(clientContacts.createdAt))
      .limit(1),
  );
  return row?.language === "en" || row?.language === "es" ? row.language : null;
}

/**
 * The language a staff member chose for the app (migration 0043), for their
 * email (PLAT-10). Null when they chose none, so the agency's default speaks.
 */
export async function staffLanguage(db: Db, tenantId: string, email: string): Promise<"en" | "es" | null> {
  const [row] = await withTenant(db, { tenantId }, (tx) =>
    tx.execute<{ language: string | null }>(
      sql`select p.language from app.staff s join app.user_preferences p on p.staff_id = s.id where lower(s.email) = ${email.trim().toLowerCase()} limit 1`,
    ),
  );
  return row?.language === "en" || row?.language === "es" ? row.language : null;
}
