import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Heading } from "@wizeworks/silicaui-react";
import { SERVICE_PHOTO_SLOT } from "@tendline/contracts";
import { Check } from "@tendline/ui/icons";
import { Photo, photoOf } from "@/components/photo";
import { Quote } from "@/components/quote";
import { getSite } from "@/lib/api";
import { telHref } from "@/lib/format";
import { words } from "@/lib/lang";
import { takesReferrals } from "@/lib/referral";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await words();
  return { title: t.services };
}

/**
 * WEB-13: each service the agency offers, one section each in the shared
 * order: who it is for, more about it, who pays, how it works, and how to
 * start. A section opens at its own address (/services#crisis), so the home
 * page and the footer link straight to it.
 */
export default async function ServicesPage() {
  const [site, { lang, t, terms }] = await Promise.all([getSite(), words()]);
  if (site.services.length === 0) notFound();
  const block = site.website.blocks.find((b) => b.kind === "services");
  const refer = takesReferrals(site);
  const email = site.website.publicEmail;

  return (
    <>
      <section className="border-b border-base-300 bg-base-100 py-10 sm:py-14">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-5 sm:px-8">
          <div className="flex max-w-3xl flex-col gap-2.5">
            <Heading level={1}>{block?.title?.[lang] ?? t.whatWeDo}</Heading>
            <p className="text-lg text-secondary">{block?.body?.[lang] ?? t.servicesLede}</p>
          </div>
          {site.services.length > 1 && (
            <nav aria-label={t.onThisPage} className="flex flex-wrap gap-2">
              {site.services.map((s) => (
                <a key={s.kind} href={`#${s.kind}`} className="btn btn-sm min-h-11">{terms.serviceLong[s.kind]}</a>
              ))}
            </nav>
          )}
        </div>
      </section>

      {site.services.map((s) => {
        const mine = site.website.services.find((w) => w.kind === s.kind);
        const photo = photoOf(site, SERVICE_PHOTO_SLOT[s.kind]);
        const paragraphs = (mine?.body?.[lang] ?? "").split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
        const steps = (mine?.steps ?? []).map((x) => x[lang]);
        const referral = s.codes.length > 0 && refer;
        const reach = s.privatePay && (site.mainPhone || email);
        const quotes = site.website.testimonials.filter((q) => q.service === s.kind).slice(0, 2);
        return (
          <section key={s.kind} id={s.kind} aria-labelledby={`${s.kind}-title`} className="scroll-mt-4 border-b border-base-300 py-12 last:border-b-0 sm:py-16">
            {/* Who it is for and who pays on the left; more about it, the steps and how to start on the right. One column on a phone. */}
            <div className="mx-auto grid w-full max-w-6xl items-start gap-8 px-5 sm:px-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-16">
              <div className="flex flex-col gap-6 lg:sticky lg:top-6">
                <div className="flex flex-col gap-3">
                  <Heading level={2} id={`${s.kind}-title`} className="text-balance">{terms.serviceLong[s.kind]}</Heading>
                  <p className="text-lg text-secondary sm:text-xl">{mine?.summary?.[lang] ?? t.serviceAbout[s.kind]}</p>
                </div>

                <ul className="flex flex-col gap-1.5">
                  {s.codes.length > 0 && (
                    <li className="flex items-start gap-2">
                      <Check aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
                      <span>
                        {t.paidByCenter}
                        <span className="text-secondary">{` · ${t.serviceCodes(s.codes)}`}</span>
                      </span>
                    </li>
                  )}
                  {s.privatePay && (
                    <li className="flex items-start gap-2">
                      <Check aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
                      <span>{t.paidPrivately}</span>
                    </li>
                  )}
                </ul>
                {photo && <Photo image={photo} lang={lang} sizes="(min-width: 1024px) 40vw, 100vw" className="aspect-[4/3] w-full rounded-box" />}
              </div>

              <div className="flex max-w-2xl flex-col gap-7 lg:pt-1.5">
                {paragraphs.length > 0 && (
                  <div className="flex flex-col gap-4">
                    {paragraphs.map((p, i) => <p key={i}>{p}</p>)}
                  </div>
                )}

                {steps.length > 0 && (
                  <div className="flex flex-col gap-4">
                    <Heading level={3} size={5}>{t.howItWorks}</Heading>
                    <ol className="flex flex-col gap-5">
                      {steps.map((step, i) => (
                        <li key={i} className="flex gap-4">
                          <span aria-hidden className="pt-0.5 font-mono text-secondary">{String(i + 1).padStart(2, "0")}</span>
                          <span className="text-lg">{step}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                )}

                {(referral || reach) && (
                  <div className="flex flex-col gap-3 rounded-box bg-base-100 p-5 sm:p-6">
                    {referral && (
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                        <Link href="/referral" className="btn btn-primary">{t.makeReferral}</Link>
                        <span className="text-secondary">{t.referralLine}</span>
                      </div>
                    )}
                    {reach && (
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                        {site.mainPhone && (
                          <a href={telHref(site.mainPhone)} className="btn">{t.serviceCall}</a>
                        )}
                        {email && <a href={`mailto:${email}`} className="btn">{t.serviceEmail}</a>}
                        <span className="text-secondary">
                          {site.mainPhone && <span className="font-mono whitespace-nowrap">{`${site.mainPhone} · `}</span>}
                          {t.privateLine}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {quotes.length > 0 && (
                  <ul className="grid gap-4 sm:grid-cols-2">
                    {quotes.map((q) => (
                      <li key={q.id}>
                        <Quote quote={q} lang={lang} terms={terms} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </section>
        );
      })}
    </>
  );
}
