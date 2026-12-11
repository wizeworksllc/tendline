import { sql } from "drizzle-orm";
import type { Db } from "./client.ts";
import { normalizeHost } from "./tenant.ts";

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
