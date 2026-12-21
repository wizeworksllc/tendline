import type { Metadata } from "next";
import { Heading } from "@wizeworks/silicaui-react";
import Link from "next/link";
import type { PublicCard } from "@tendline/contracts";
import { PhoneCall } from "@tendline/ui/icons";
import { AgencyLockup } from "@tendline/ui/agency-mark";
import { LanguageLink } from "@/components/language-link";
import { api, getBranding, getSite } from "@/lib/api";
import { telHref } from "@/lib/format";
import { words } from "@/lib/lang";

export async function generateMetadata(): Promise<Metadata> {
  const branding = await getBranding();
  return { title: { absolute: branding?.displayName ?? "Visit code" }, robots: { index: false, follow: false } };
}

/** The visit code's short code, null when it was turned off, or "unknown" when none has this token. */
async function lookUp(token: string): Promise<string | null | "unknown"> {
  const res = await api(`/public/cards/${encodeURIComponent(token)}`);
  if (res.status === 404) return "unknown";
  if (!res.ok) throw new Error(`GET /public/cards failed with ${res.status}`);
  return ((await res.json()) as PublicCard).shortCode;
}

/**
 * WEB-06: the page a phone opens when someone scans the visit code in a
 * client's binder. Whoever scans it (a relative, a sitter, a neighbor) learns
 * who to call and what to say; they never learn who the person is. Staff scan
 * the same code from the field app to check in, which never opens this page.
 */
export default async function CardPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const [branding, site, { t, lang }, code] = await Promise.all([getBranding(), getSite(), words(), lookUp(token)]);
  // W04: only a code in use can say "this person gets support from us"; an unknown or retired one cannot.
  const known = code !== "unknown" && code !== null;
  if (!branding) return null;
  const phone = branding.crisisLineNumber ?? site.mainPhone;
  const shortName = branding.shortName ?? branding.displayName;

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-base-300 bg-base-100">
        <div className="mx-auto flex w-full max-w-xl items-center gap-2.5 px-5 py-2.5 lg:max-w-5xl lg:px-8">
          <Link href="/" className="mr-auto flex min-h-11 min-w-0 items-center gap-2.5 text-base-content no-underline">
            <AgencyLockup branding={branding} size="sm" />
          </Link>
          <LanguageLink to={lang === "es" ? "en" : "es"} label={t.otherLanguage} className="flex min-h-11 items-center text-sm font-semibold" />
        </div>
      </header>

      {/* Phone: one column, the call first after the words. Desktop: the words and the visit code on the left, the calls and the staff note on the right (the mockup). */}
      <main id="content" className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-5 pt-6 pb-5 lg:max-w-5xl lg:flex-none lg:flex-row lg:items-start lg:gap-8 lg:px-8 lg:pt-14">
        <div className="contents lg:flex lg:flex-[999_1_28rem] lg:flex-col lg:gap-4">
          <Heading level={1} size={2} className="order-1 text-balance">{known ? t.cardTitle(branding.displayName) : t.cardTitleUnknown}</Heading>
          <p className="order-2 text-base text-secondary lg:text-lg">{known ? t.cardBody : t.cardBodyUnknown}</p>
          <div className="order-5">
            {code === "unknown" ? (
              <p>{t.cardUnknown}</p>
            ) : code === null ? (
              <p>{t.cardInactive}</p>
            ) : (
              <p>
                {t.cardCode(code).split(code).flatMap((part, i) => (i === 0 ? [part] : [<span key={i} className="font-mono font-medium">{code}</span>, part]))}
              </p>
            )}
          </div>
        </div>

        <div className="contents lg:flex lg:flex-[1_1_20rem] lg:flex-col lg:gap-3">
          {phone && (
            <a
              href={telHref(phone)}
              className="order-3 flex min-h-18 items-center gap-3 rounded-box bg-primary px-5 py-3 text-primary-content no-underline hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <PhoneCall aria-hidden className="size-7 shrink-0" />
              <span className="flex flex-col">
                <span className="whitespace-nowrap text-lg font-semibold">{t.call(phone)}</span>
                <span className="text-sm opacity-90">{t.dayOrNight}</span>
              </span>
            </a>
          )}
          <p className="order-4 -mb-1 text-sm font-semibold text-error">{t.dangerToLife}</p>
          <a href="tel:911" className="order-4 btn btn-lg w-full border-base-300 bg-base-100 font-semibold text-error">
            {t.call911}
          </a>
          <div className="order-6 mt-auto flex flex-col gap-1 rounded-xl border border-base-300 bg-base-100 p-4 text-sm sm:mt-6 lg:mt-3">
            <span className="font-semibold">{t.cardStaffTitle(shortName)}</span>
            <span className="text-secondary">{t.cardStaffBody}</span>
          </div>
          <Link href={branding.privacyUrl ?? "/privacy"} className="order-7 flex min-h-11 items-center self-start text-sm text-secondary hover:text-base-content">
            {t.privacy}
          </Link>
        </div>
      </main>
    </div>
  );
}
