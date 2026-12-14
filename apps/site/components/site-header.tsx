import Link from "next/link";
import type { Branding, SiteImage } from "@tendline/contracts";
import type { Lang, SiteWords } from "@tendline/i18n";
import { AgencyLockup } from "./agency-lockup";
import { LanguageLink } from "./language-link";

const NAV_LINK = "flex min-h-11 items-center font-medium text-base-content no-underline hover:text-primary";

/**
 * The agency's name, the two places a visitor goes, the language switch, and
 * the referral button. Services only when the home page has that section, and
 * Resources only when the agency posted some
 * (WEB-02: no link that goes nowhere). On a phone it is one row: the name and the language;
 * the page itself leads with the referral button and the crisis line.
 */
export function SiteHeader({
  branding,
  images,
  t,
  lang,
  hasServices,
  hasTeam,
  hasResources,
  takesReferrals,
}: {
  branding: Branding;
  images: SiteImage[];
  t: SiteWords;
  lang: Lang;
  hasServices: boolean;
  hasTeam: boolean;
  hasResources: boolean;
  takesReferrals: boolean;
}) {
  return (
    <header id="top" className="border-b border-base-300 bg-base-100">
      <div className="mx-auto flex w-full max-w-6xl items-center gap-x-6 px-5 py-2.5 sm:px-8">
        <Link href="/" className="mr-auto flex min-h-11 min-w-0 items-center text-base-content no-underline">
          <AgencyLockup branding={branding} images={images} tone="light" />
        </Link>
        <nav aria-label={t.mainNav} className="flex shrink-0 gap-x-6">
          {hasServices && <Link href="/#services" className={`${NAV_LINK} max-sm:hidden`}>{t.services}</Link>}
          {/* WEB-09: only when the agency shows someone. */}
          {hasTeam && <Link href="/#team" className={`${NAV_LINK} max-md:hidden`}>{t.ourTeam}</Link>}
          {/* CONTENT-08: only when the agency has live items for the public. */}
          {hasResources && <Link href="/resources" className={`${NAV_LINK} max-sm:hidden`}>{t.resources}</Link>}
          <LanguageLink to={lang === "es" ? "en" : "es"} label={t.otherLanguage} className={NAV_LINK} />
        </nav>
        {takesReferrals && <Link href="/referral" className="btn btn-primary max-sm:hidden">{t.makeReferral}</Link>}
      </div>
    </header>
  );
}
