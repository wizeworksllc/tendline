import { takesReferrals } from "@/lib/referral";
import Link from "next/link";
import { Heading } from "@wizeworks/silicaui-react";
import { clickableCardClasses } from "@wizeworks/silicaui-react/server";
import type { Branding, PublicSite } from "@tendline/contracts";
import { terms as termsIn, type Lang, type SiteWords, type Terms } from "@tendline/i18n";
import { AgencyLockup } from "@tendline/ui/agency-mark";
import { ArrowUp, CalendarDays, GraduationCap, Languages, Lock, Mail, MapPin, PhoneCall, ShieldCheck } from "@tendline/ui/icons";
import { telHref } from "@/lib/format";
import { LanguageLink } from "./language-link";
import { hasAbout } from "@/lib/about";

const FOOT_LINK = "flex min-h-11 items-center text-neutral-content/80 no-underline hover:text-neutral-content";
const QUIET = "text-sm text-neutral-content/80";
const CARD = clickableCardClasses({ className: "gap-2.5 p-6 no-underline" });
const DARK_CARD = clickableCardClasses({ className: "gap-2.5 border border-neutral-content/15 bg-neutral-content/5 p-6 text-neutral-content no-underline" });

interface FooterProps {
  branding: Branding;
  site: PublicSite;
  t: SiteWords;
  terms: Terms;
  lang: Lang;
  staffHref: string | null;
  portalHref: string | null;
}

/** One fact the agency can prove: what it is, and the number that proves it. */
function Proof({ icon, title, detail, mono = false }: { icon: React.ReactNode; title: string; detail: React.ReactNode; mono?: boolean }) {
  return (
    <span className="flex gap-3.5">
      {icon}
      <span className="flex flex-col gap-0.5">
        <span className="font-semibold">{title}</span>
        <span className={`${QUIET} ${mono ? "font-mono" : ""}`}>{detail}</span>
      </span>
    </span>
  );
}

/**
 * WEB-07: every way to reach the agency, the facts that show it is real
 * (its Regional Centers and vendor numbers, its BCBA, its notices), then the
 * links every page needs (WEB-04). A way the agency has not set is left out,
 * never shown empty. The crisis line leads and cannot be turned off.
 */
export function SiteFooter({ branding, site, t, terms, lang, staffHref, portalHref }: FooterProps) {
  const crisisLine = branding.crisisLineNumber;
  const agency = site.legalName ?? branding.displayName;
  const { publicEmail, phoneHours, tagline, bcbaCertificate } = site.website;
  // Each language by its own name, so a reader finds theirs whatever the page is in.
  const selfName = (l: Lang) => termsIn(l).language[l];
  const icon = "size-7 shrink-0";
  const proofIcon = "mt-0.5 size-6 shrink-0 text-neutral-content/80";

  return (
    <footer id="contact" className="site-footer scroll-mt-4">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-12 px-5 pt-14 sm:px-8 sm:pt-20">
        <div className="flex flex-wrap items-end gap-x-12 gap-y-3">
          <Heading level={2} size="display-3" className="flex-[1_1_28rem] text-balance">{t.footerTitle}</Heading>
          <p className="flex-[1_1_20rem] text-lg text-neutral-content/80">{t.footerLede}</p>
        </div>

        <ul className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {crisisLine && (
            <li className="flex">
              <a href={telHref(crisisLine)} className={`${CARD} flex-1`}>
                <PhoneCall aria-hidden className={`${icon} text-primary`} />
                <span className="font-semibold">{t.crisisCard}</span>
                <span className="font-mono text-xl font-semibold whitespace-nowrap">{crisisLine}</span>
                <span className="text-sm text-secondary">{t.dangerFirst}</span>
              </a>
            </li>
          )}
          {site.mainPhone && (
            <li className="flex">
              <a href={telHref(site.mainPhone)} className={`${DARK_CARD} flex-1`}>
                <CalendarDays aria-hidden className={icon} />
                <span className="font-semibold">{takesReferrals(site) ? t.intakeCard : t.callCard}</span>
                <span className="font-mono text-lg font-semibold whitespace-nowrap">{site.mainPhone}</span>
                {phoneHours && <span className={QUIET}>{phoneHours[lang]}</span>}
              </a>
            </li>
          )}
          {publicEmail && (
            <li className="flex">
              <a href={`mailto:${publicEmail}`} className={`${DARK_CARD} flex-1`}>
                <Mail aria-hidden className={icon} />
                <span className="font-semibold">{t.emailCard}</span>
                <span className="font-mono font-semibold break-all">{publicEmail}</span>
                <span className={QUIET}>{t.emailNote}</span>
              </a>
            </li>
          )}
          {site.mailingAddress && (
            <li className="flex">
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(site.mailingAddress)}`}
                className={`${DARK_CARD} flex-1`}
              >
                <MapPin aria-hidden className={icon} />
                <span className="font-semibold">{t.officeCard}</span>
                <span className="font-semibold">{site.mailingAddress}</span>
                <span className={QUIET}>{t.officeNote}. <span className="underline">{t.directions}</span></span>
              </a>
            </li>
          )}
        </ul>

        <ul className="grid gap-x-6 gap-y-5 border-y border-neutral-content/15 py-7 sm:grid-cols-2 lg:grid-cols-3">
          {site.regionalCenters.length > 0 && (
            <li className="sm:col-span-2 lg:col-span-3">
              <Proof
                icon={<ShieldCheck aria-hidden className={proofIcon} />}
                title={t.vendoredWith(site.regionalCenters.map((c) => c.name))}
                detail={site.vendorNumbers.length > 0 ? t.vendorNumbers(site.vendorNumbers) : null}
                mono
              />
            </li>
          )}
          {bcbaCertificate && (
            <li>
              <Proof icon={<GraduationCap aria-hidden className={proofIcon} />} title={t.bcbaLed} detail={t.bcbaCertificate(bcbaCertificate)} mono />
            </li>
          )}
          <li>
            <Link href={branding.privacyUrl ?? "/privacy"} className="text-neutral-content no-underline">
              <Proof icon={<Lock aria-hidden className={proofIcon} />} title={t.privacyHow} detail={<span className="underline">{t.privacyPolicy}</span>} />
            </Link>
          </li>
          <li>
            <Link href="/nondiscrimination#language-help" lang="es" className="text-neutral-content no-underline">
              <Proof icon={<Languages aria-hidden className={proofIcon} />} title={t.languageHelp} detail={<span lang={lang}>{t.languageHelpMore}</span>} />
            </Link>
          </li>
        </ul>

        <div className="flex flex-wrap gap-x-14 gap-y-8">
          <div className="flex flex-[2_1_18rem] flex-col items-start gap-4">
            <AgencyLockup branding={branding} tone="dark" size="lg" />
            {tagline && <p className="max-w-sm text-neutral-content/80">{tagline[lang]}</p>}
            <nav aria-label={t.language} className="flex gap-1">
              {(["en", "es"] as const).map((to) =>
                to === lang ? (
                  <span key={to} aria-current="true" lang={to} className="btn btn-sm min-h-11">{selfName(to)}</span>
                ) : (
                  <LanguageLink key={to} to={to} label={selfName(to)} className="btn btn-sm btn-ghost min-h-11 text-neutral-content" />
                ),
              )}
            </nav>
          </div>
          {site.services.length > 0 && (
            <nav aria-label={t.services} className="flex flex-[1_1_9rem] flex-col">
              <span className="mb-1 font-semibold">{t.services}</span>
              {site.services.map((s) => (
                <Link key={s.kind} href={`/services#${s.kind}`} className={FOOT_LINK}>{terms.serviceLong[s.kind]}</Link>
              ))}
            </nav>
          )}
          <nav aria-label={t.forYou} className="flex flex-[1_1_9rem] flex-col">
            <span className="mb-1 font-semibold">{t.forYou}</span>
            {takesReferrals(site) && <Link href="/referral" className={FOOT_LINK}>{t.makeReferral}</Link>}
            <Link href="/contact" className={FOOT_LINK}>{t.contactPage.title}</Link>
            {portalHref && <a href={portalHref} className={FOOT_LINK}>{t.familySignIn}</a>}
            {site.hasResources && <Link href="/resources" className={FOOT_LINK}>{t.resources}</Link>}
            {site.website.roles.length > 0 && <Link href="/careers" className={FOOT_LINK}>{t.careers}</Link>}
          </nav>
          <nav aria-label={t.about} className="flex flex-[1_1_9rem] flex-col">
            <span className="mb-1 font-semibold">{t.about}</span>
            {hasAbout(site) && <Link href="/about" className={FOOT_LINK}>{t.aboutUs}</Link>}
            {site.website.team.length > 0 && <Link href="/about#team" className={FOOT_LINK}>{t.ourTeam}</Link>}
            {site.website.testimonials.length > 0 && <Link href="/testimonials" className={FOOT_LINK}>{t.testimonials}</Link>}
            {site.regionalCenters.length > 0 && <Link href="/#where" className={FOOT_LINK}>{t.whereWeWork}</Link>}
            <Link href="/accessibility" className={FOOT_LINK}>{t.accessibilityTitle}</Link>
            {staffHref && <a href={staffHref} className={FOOT_LINK}>{t.staffSignIn}</a>}
          </nav>
        </div>
      </div>

      <div className="site-footer-base mt-14">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-7 gap-y-2 px-5 py-4 text-sm sm:px-8">
          <span className="text-neutral-content/80">{t.copyright(new Date().getUTCFullYear(), agency)}</span>
          <nav aria-label={t.legal} className="mr-auto flex flex-wrap gap-x-5">
            <Link href={branding.privacyUrl ?? "/privacy"} className={FOOT_LINK}>{t.privacy}</Link>
            <Link href="/nondiscrimination" className={FOOT_LINK}>{t.nondiscriminationTitle}</Link>
            <Link href="/accessibility" className={FOOT_LINK}>{t.accessibilityTitle}</Link>
            <Link href={branding.termsUrl ?? "/terms"} className={FOOT_LINK}>{t.terms}</Link>
          </nav>
          <a href="https://tendline.app" className="flex min-h-11 items-center" aria-label={t.poweredBy}>
            <img src="/brand/tendline-horizontal-reversed.svg" alt="" className="h-4 w-auto opacity-80" />
          </a>
          <a href="#top" className="btn btn-sm btn-ghost min-h-11 text-neutral-content">
            {t.backToTop}
            <ArrowUp aria-hidden className="size-4" />
          </a>
        </div>
      </div>
    </footer>
  );
}
