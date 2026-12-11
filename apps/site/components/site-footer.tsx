import Link from "next/link";
import type { Branding, PublicSite } from "@tendline/contracts";
import type { SiteWords } from "@tendline/i18n";
import { telHref } from "@/lib/format";

const FOOT_LINK = "flex min-h-11 items-center text-secondary hover:text-base-content";

/**
 * Who the agency is, how to reach it, and the links every page needs (WEB-04).
 * Privacy and terms are the site's own pages unless branding names others (WEB-02).
 */
export function SiteFooter({ branding, site, t, staffHref, portalHref }: { branding: Branding; site: PublicSite; t: SiteWords; staffHref: string | null; portalHref: string | null }) {
  return (
    <footer className="border-t border-base-300 bg-base-100">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap gap-x-12 gap-y-4 px-5 py-8 text-sm text-secondary sm:px-8">
        <div className="flex min-w-64 flex-1 flex-col gap-1">
          <span className="font-semibold text-base-content">{site.legalName ?? branding.displayName}</span>
          {site.regionalCenters.length > 0 && <span>{site.regionalCenters.map((c) => c.name).join(" · ")}</span>}
          {site.mainPhone && (
            <a href={telHref(site.mainPhone)} className="self-start text-secondary hover:text-base-content">{site.mainPhone}</a>
          )}
        </div>
        <nav aria-label={t.footerNav} className="flex flex-wrap items-start gap-x-5">
          {site.hasResources && <Link href="/resources" className={FOOT_LINK}>{t.resources}</Link>}
          <Link href={branding.privacyUrl ?? "/privacy"} className={FOOT_LINK}>{t.privacy}</Link>
          <Link href={branding.termsUrl ?? "/terms"} className={FOOT_LINK}>{t.terms}</Link>
          {portalHref && <a href={portalHref} className={FOOT_LINK}>{t.familySignIn}</a>}
          {staffHref && <a href={staffHref} className={FOOT_LINK}>{t.staffSignIn}</a>}
        </nav>
        <a href="https://tendline.app" className="flex basis-full items-center gap-2 text-secondary no-underline" aria-label={t.poweredBy}>
          <img src="/brand/tendline-horizontal.svg" alt="" className="h-4 w-auto opacity-70" />
        </a>
      </div>
    </footer>
  );
}
