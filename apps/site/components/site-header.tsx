import Link from "next/link";
import type { Branding } from "@tendline/contracts";
import type { Lang, SiteWords } from "@tendline/i18n";
import { AgencyLockup } from "@tendline/ui/agency-mark";
import { LanguageLink } from "./language-link";

const NAV_LINK = "flex min-h-11 items-center font-medium text-base-content no-underline hover:text-primary";

/**
 * The agency's name, the two places a visitor goes, the language switch, and
 * the referral button. Services only when the agency offers one, and
 * Resources only when the agency posted some
 * (WEB-02: no link that goes nowhere). Under 768 px it is one row: the name,
 * the language and a short referral button; the places move to the dock at the
 * bottom of the screen (NAV-11), never behind a menu button.
 */
export function SiteHeader({
  branding,
  t,
  lang,
  hasServices,
  hasAbout,
  hasTestimonials,
  hasResources,
  takesReferrals,
}: {
  branding: Branding;
  t: SiteWords;
  lang: Lang;
  hasServices: boolean;
  hasAbout: boolean;
  hasTestimonials: boolean;
  hasResources: boolean;
  takesReferrals: boolean;
}) {
  return (
    <header id="top" className="border-b border-base-300 bg-base-100">
      <div className="mx-auto flex w-full max-w-6xl items-center gap-x-6 px-5 py-2.5 max-md:gap-x-4 sm:px-8">
        <Link href="/" className="mr-auto flex min-h-11 min-w-0 items-center text-base-content no-underline">
          <AgencyLockup branding={branding} tone="light" />
        </Link>
        <nav aria-label={t.mainNav} className="flex shrink-0 gap-x-6 max-md:gap-x-4">
          {hasServices && <Link href="/services" className={`${NAV_LINK} max-md:hidden`}>{t.services}</Link>}
          {/* WEB-14: only when the about page has something to show. */}
          {hasAbout && <Link href="/about" className={`${NAV_LINK} max-md:hidden`}>{t.aboutUs}</Link>}
          {/* WEB-15: only when the agency shows a quote; on a wide screen, where it fits. */}
          {hasTestimonials && <Link href="/testimonials" className={`${NAV_LINK} max-lg:hidden`}>{t.testimonials}</Link>}
          {/* CONTENT-08: only when the agency has live items for the public. */}
          {hasResources && <Link href="/resources" className={`${NAV_LINK} max-md:hidden`}>{t.resources}</Link>}
          {/* WEB-16 */}
          <Link href="/contact" className={`${NAV_LINK} max-md:hidden`}>{t.contact}</Link>
          <LanguageLink to={lang === "es" ? "en" : "es"} label={t.otherLanguage} className={NAV_LINK} />
        </nav>
        {takesReferrals && (
          <Link href="/referral" className="btn btn-primary max-md:btn-sm">
            <span className="md:hidden">{t.referShort}</span>
            <span className="max-md:hidden">{t.makeReferral}</span>
          </Link>
        )}
      </div>
    </header>
  );
}
