import { takesReferrals } from "@/lib/referral";
import { hasAbout } from "@/lib/about";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { SiteDock, type DockPlace } from "@/components/site-dock";
import { getBranding, getSite } from "@/lib/api";
import { words } from "@/lib/lang";
import { portalHref, staffHref } from "@/lib/links";

/** The website's frame: skip link, header, content, footer. The card page has its own, smaller frame. */
export async function SiteFrame({ children }: { children: React.ReactNode }) {
  const [branding, site, { t, terms, lang }] = await Promise.all([getBranding(), getSite(), words()]);
  // WEB-13: the services page shows whenever the agency offers a service.
  const hasServices = site.services.length > 0;
  // NAV-11: the phone dock holds the same places as the header, plus the footer's ways to reach the agency.
  const places: DockPlace[] = [
    { href: "/", label: t.home, icon: "home" },
    ...(hasServices ? [{ href: "/services", label: t.services, icon: "services" } as const] : []),
    ...(hasAbout(site) ? [{ href: "/about", label: t.aboutShort, icon: "about" } as const] : []),
    ...(site.hasResources ? [{ href: "/resources", label: t.resources, icon: "resources" } as const] : []),
    { href: "#contact", label: t.contact, icon: "contact" },
  ];
  return (
    <>
      <a href="#content" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-base-100 focus:px-4 focus:py-2">
        {t.skipToContent}
      </a>
      <SiteHeader branding={branding!} t={t} lang={lang} hasServices={hasServices} hasAbout={hasAbout(site)} hasTestimonials={site.website.testimonials.length > 0} hasResources={site.hasResources} takesReferrals={takesReferrals(site)} />
      <main id="content" className="flex-1">{children}</main>
      <SiteFooter branding={branding!} site={site} t={t} terms={terms} lang={lang} staffHref={await staffHref(site)} portalHref={await portalHref(site)} />
      {/* Room under the footer so the dock never covers it. */}
      <div aria-hidden className="site-footer-base h-[calc(4rem+env(safe-area-inset-bottom))] md:hidden" />
      <SiteDock places={places} label={t.dockLabel} />
    </>
  );
}
