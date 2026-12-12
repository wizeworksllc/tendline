import { takesReferrals } from "@/lib/referral";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getBranding, getSite } from "@/lib/api";
import { words } from "@/lib/lang";
import { portalHref, staffHref } from "@/lib/links";

/** The website's frame: skip link, header, content, footer. The card page has its own, smaller frame. */
export async function SiteFrame({ children }: { children: React.ReactNode }) {
  const [branding, site, { t, terms, lang }] = await Promise.all([getBranding(), getSite(), words()]);
  // WEB-10: a header link only for a section that is on.
  const on = (kind: string) => site.website.blocks.some((b) => b.kind === kind && b.enabled);
  return (
    <>
      <a href="#content" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-base-100 focus:px-4 focus:py-2">
        {t.skipToContent}
      </a>
      <SiteHeader branding={branding!} images={site.website.images} t={t} lang={lang} hasServices={site.services.length > 0 && on("services")} hasTeam={site.website.team.length > 0 && on("team")} hasResources={site.hasResources} takesReferrals={takesReferrals(site)} />
      <main id="content" className="flex-1">{children}</main>
      <SiteFooter branding={branding!} site={site} t={t} terms={terms} lang={lang} staffHref={await staffHref(site)} portalHref={await portalHref(site)} />
    </>
  );
}
