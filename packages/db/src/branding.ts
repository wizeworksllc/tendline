import { and, asc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { BRAND_IMAGE_SLOTS, SIGN_IN_PHOTO_SLOT, type BrandImageSlot, type SignInBrand } from "@tendline/contracts";
import type { Db } from "./client.ts";
import { agencySettings, clientContacts, siteImages } from "./schema.ts";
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
  wordmarkLight: string | null;
  wordmarkDark: string | null;
  homeScreenIcon: string | null;
  supportEmail: string | null;
  supportPhone: string | null;
  crisisLineNumber: string | null;
  privacyUrl: string | null;
  termsUrl: string | null;
  terminology: Record<string, { en: string; es: string }>;
  /** PLAT-01, TEN-03 (D-60): the sign-in pages' panel. */
  signIn: SignInBrand;
  /** The consultant app's main host, or null. The API turns it into an address. */
  fieldHost: string | null;
};

type BrandingRow = Omit<PublicBranding, "wordmarkLight" | "wordmarkDark" | "homeScreenIcon" | "signIn"> & {
  tenantId: string;
  signInLogoHeight: number | null;
  signInLineEn: string | null;
  signInLineEs: string | null;
};

/**
 * Public branding for a host (TEN-03), or null: answer 404. Never client data.
 * A brand image the agency uploaded on Settings: Website (WEB-08) comes before
 * the one Tendline set, so every app shows the agency's own. Its address is
 * /media/<id> on the agency's own host: each app sends that on to the API.
 */
export async function getPublicBranding(db: Db, host: string): Promise<PublicBranding | null> {
  const [found] = await db.execute<BrandingRow>(sql`
    select tenant_id          as "tenantId",
           tenant_slug        as "tenantSlug",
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
           terminology,
           sign_in_logo_height as "signInLogoHeight",
           sign_in_line_en    as "signInLineEn",
           sign_in_line_es    as "signInLineEs",
           field_host         as "fieldHost"
      from platform.public_branding(${normalizeHost(host)})`);
  if (!found) return null;
  const { tenantId, signInLogoHeight, signInLineEn, signInLineEs, ...row } = found;
  const [uploaded, photo] = await Promise.all([brandImagesOf(db, tenantId), signInPhotoOf(db, tenantId)]);
  const image = (slot: BrandImageSlot) => uploaded.find((i) => i.slot === slot);
  const src = (slot: BrandImageSlot) => {
    const i = image(slot);
    return i ? `/media/${i.id}` : null;
  };
  const icon = image("icon");
  return {
    ...row,
    logoLight: src("logo") ?? row.logoLight,
    logoDark: src("logo_dark") ?? row.logoDark,
    mark: src("icon") ?? row.mark,
    wordmarkLight: src("wordmark"),
    wordmarkDark: src("wordmark_dark"),
    homeScreenIcon: icon && icon.contentType !== "image/svg+xml" ? `/media/${icon.id}` : null,
    signIn: {
      logoHeight: signInLogoHeight,
      line: signInLineEn && signInLineEs ? { en: signInLineEn, es: signInLineEs } : null,
      photo,
    },
  };
}

/** PLAT-01 (D-60): the photo beside the sign-in form, from Settings: Branding. A photo always has a size and both descriptions (0060). */
async function signInPhotoOf(db: Db, tenantId: string): Promise<SignInBrand["photo"]> {
  const [p] = await withTenant(db, { tenantId }, (tx) =>
    tx
      .select({ id: siteImages.id, width: siteImages.width, height: siteImages.height, altEn: siteImages.altEn, altEs: siteImages.altEs })
      .from(siteImages)
      .where(eq(siteImages.slot, SIGN_IN_PHOTO_SLOT)),
  );
  if (!p || !p.width || !p.height || !p.altEn || !p.altEs) return null;
  return { src: `/media/${p.id}`, width: p.width, height: p.height, alt: { en: p.altEn, es: p.altEs } };
}

/** WEB-08: the brand images the agency uploaded on Settings: Website. */
function brandImagesOf(db: Db, tenantId: string) {
  return withTenant(db, { tenantId }, (tx) =>
    tx
      .select({ id: siteImages.id, slot: siteImages.slot, contentType: siteImages.contentType, width: siteImages.width, height: siteImages.height })
      .from(siteImages)
      .where(inArray(siteImages.slot, [...BRAND_IMAGE_SLOTS])),
  );
}

/** TEN-06: the name and language of a suspended agency at this host, or null. Nothing else about it is served. */
export async function getPausedAgency(db: Db, host: string): Promise<{ displayName: string; defaultLanguage: string } | null> {
  const [row] = await db.execute<{ displayName: string; defaultLanguage: string }>(sql`
    select display_name as "displayName", default_language as "defaultLanguage" from platform.paused_agency(${normalizeHost(host)})`);
  return row ?? null;
}

/** PLAT-10: a brand image as an email shows it: a full address, and its shape so the email can size it. */
export type EmailImage = { src: string; width: number; height: number };

/** PLAT-10: the agency as its emails show it (D-38): its branding and the details from Settings > General. */
export type MailBranding = PublicBranding & {
  tenantId: string;
  mainPhone: string | null;
  mailingAddress: string | null;
  /** The brand images it uploaded, each the PNG copy made for email. */
  emailImages: Partial<Record<BrandImageSlot, EmailImage>>;
};

/** The agency at this host, for an email, or null when no agency answers there. */
export async function getMailBranding(db: Db, host: string): Promise<MailBranding | null> {
  const [branding, tenant] = await Promise.all([getPublicBranding(db, host), resolveTenant(db, host)]);
  if (!branding || !tenant) return null;
  const [s] = await withTenant(db, { tenantId: tenant.tenantId }, (tx) =>
    tx.select({ mainPhone: agencySettings.mainPhone, mailingAddress: agencySettings.mailingAddress }).from(agencySettings),
  );
  // A mail client fetches an image from the open web, so the address is in full, on the agency's own host. A
  // laptop's .localhost address reaches no mail client: there the email shows the name the image stands for.
  const emailImages: MailBranding["emailImages"] = {};
  for (const i of await brandImagesOf(db, tenant.tenantId)) {
    if (i.width && i.height) emailImages[i.slot as BrandImageSlot] = { src: `https://${normalizeHost(host)}/media/${i.id}?as=email`, width: i.width, height: i.height };
  }
  return { ...branding, tenantId: tenant.tenantId, mainPhone: s?.mainPhone ?? null, mailingAddress: s?.mailingAddress ?? null, emailImages };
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
