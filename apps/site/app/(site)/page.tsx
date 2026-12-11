import Link from "next/link";
import { Heading } from "@wizeworks/silicaui-react";
import { SERVICE_PHOTO_SLOT, sitePhotoWidths, type SiteImage, type SiteImageSlot } from "@tendline/contracts";
import { initials } from "@tendline/ui";
import { PhoneCall } from "@tendline/ui/icons";
import { getBranding, getSite } from "@/lib/api";
import { telHref } from "@/lib/format";
import { words } from "@/lib/lang";

const SHELL = "mx-auto w-full max-w-6xl px-5 sm:px-8";

/** WEB-08: an agency photo at the width the screen needs, kept at upload. The agency described it in both languages. */
function Photo({ image, lang, sizes, className, first }: { image: SiteImage; lang: "en" | "es"; sizes: string; className: string; first?: boolean }) {
  const width = image.width ?? 1200;
  return (
    <img
      src={image.src}
      srcSet={sitePhotoWidths(width).map((w) => `${image.src}${w === width ? "" : `?w=${w}`} ${w}w`).join(", ")}
      sizes={sizes}
      alt={image.alt?.[lang] ?? ""}
      width={width}
      height={image.height ?? 900}
      loading={first ? "eager" : "lazy"}
      fetchPriority={first ? "high" : undefined}
      decoding="async"
      className={`h-auto object-cover ${className}`}
    />
  );
}

/** WEB-01: what the agency does, how a referral works, where it works, and the crisis line for its clients. */
export default async function Home() {
  const [branding, site, { t, terms, lang }] = await Promise.all([getBranding(), getSite(), words()]);
  const crisisLine = branding?.crisisLineNumber ?? null;
  const photo = (slot: SiteImageSlot) => site.website.images.find((i) => i.slot === slot) ?? null;
  const hero = photo("hero");
  const counties = [...new Set(site.regionalCenters.flatMap((c) => c.counties))];

  return (
    <>
      <section className="border-b border-base-300 bg-base-100 py-8 sm:py-20">
        <div className={`${SHELL} grid items-center gap-8 sm:gap-10 ${hero ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)]" : ""}`}>
          <div className={`flex flex-wrap items-end gap-8 sm:gap-10 ${hero ? "lg:flex-col lg:items-stretch" : ""}`}>
            <div className={`flex max-w-3xl flex-[999_1_32rem] flex-col gap-5 ${hero ? "lg:flex-none" : ""}`}>
              <Heading level={1} size="display-3" className="text-balance">{t.heroTitle}</Heading>
              <p className="text-lg text-secondary sm:text-xl">{t.heroBody}</p>
              <div className="flex flex-wrap gap-3">
                <Link href="/referral" className="btn btn-primary btn-lg">{t.makeReferral}</Link>
                {site.services.length > 0 && <Link href="#services" className="btn btn-lg">{t.whatWeDo}</Link>}
              </div>
            </div>
            {crisisLine && (
              <a
                href={telHref(crisisLine)}
                className={`order-first flex flex-[1_1_20rem] flex-col gap-1.5 rounded-box bg-neutral p-5 text-neutral-content no-underline hover:opacity-95 sm:order-none sm:p-6 ${hero ? "lg:flex-none lg:self-start" : ""}`}
              >
                <span>{t.crisisQuestion}</span>
                <span className="flex items-center gap-3 font-mono text-2xl font-semibold whitespace-nowrap">
                  <PhoneCall aria-hidden className="size-6 shrink-0" />
                  {crisisLine}
                </span>
                <span className="text-sm opacity-90">{t.crisisAnswered}</span>
              </a>
            )}
          </div>
          {hero && (
            <Photo
              image={hero}
              lang={lang}
              first
              sizes="(min-width: 1024px) 45vw, 100vw"
              className="aspect-[5/4] w-full rounded-[1.75rem_1.75rem_1.75rem_7.5rem]"
            />
          )}
        </div>
      </section>

      {site.services.length > 0 && (
        <section id="services" aria-labelledby="services-title" className="scroll-mt-4 py-14 sm:py-16">
          <div className={`${SHELL} flex flex-col gap-7`}>
            <Heading level={2} id="services-title">{t.whatWeDo}</Heading>
            <ul className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
              {site.services.map((s) => (
                <li key={s.kind} className="flex flex-col gap-2.5">
                  {photo(SERVICE_PHOTO_SLOT[s.kind]) && (
                    <Photo
                      image={photo(SERVICE_PHOTO_SLOT[s.kind])!}
                      lang={lang}
                      sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 100vw"
                      className="mb-2 aspect-[4/3] w-full rounded-box"
                    />
                  )}
                  <span className="border-t-2 border-base-content pt-4">
                    <Heading level={3} size={4}>{terms.serviceLong[s.kind]}</Heading>
                  </span>
                  <p className="text-secondary">{t.serviceAbout[s.kind]}</p>
                  <span className="text-sm">{t.serviceCodes(s.codes)}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {site.website.team.length > 0 && (
        <section id="team" aria-labelledby="team-title" className="scroll-mt-4 border-t border-base-300 bg-base-100 py-14 sm:py-16">
          <div className={`${SHELL} flex flex-col gap-8`}>
            <div className="flex flex-wrap items-end gap-x-14 gap-y-3">
              <Heading level={2} id="team-title" className="flex-[1_1_24rem] text-balance">{t.teamTitle}</Heading>
              <p className="flex-[1_1_20rem] text-secondary">{t.teamBody}</p>
            </div>
            <ul className="grid grid-cols-2 gap-x-5 gap-y-7 md:grid-cols-3 lg:grid-cols-4">
              {site.website.team.map((m) => (
                <li key={m.staffId} className="flex flex-col gap-3">
                  {/* WEB-09: the person's portrait, or their initials until the agency uploads one. Named in the text below. */}
                  {m.portrait ? (
                    <img src={m.portrait.src} alt="" width={m.portrait.width ?? 800} height={m.portrait.height ?? 800} loading="lazy" decoding="async" className="aspect-square h-auto w-full rounded-box object-cover" />
                  ) : (
                    <span aria-hidden className="grid aspect-square w-full place-items-center rounded-box bg-base-200 text-4xl font-semibold text-secondary">
                      {initials(null, m.name)}
                    </span>
                  )}
                  <span className="flex flex-col">
                    <span className="text-lg font-semibold">{m.name}</span>
                    <span className="text-sm text-secondary">{m.title[lang]}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <section aria-labelledby="how-title" className="border-y border-base-300 bg-base-100 py-14 sm:py-16">
        <div className={`${SHELL} flex flex-wrap gap-10`}>
          <div className="flex flex-[1_1_18rem] flex-col items-start gap-4">
            <Heading level={2} id="how-title">{t.howReferralsWork}</Heading>
            <p className="text-secondary">{t.howReferralsBody}</p>
            <Link href="/referral" className="btn btn-primary">{t.makeReferral}</Link>
          </div>
          <ol className="flex flex-[2_1_30rem] flex-col gap-6">
            {t.steps.map((step, i) => (
              <li key={step.title} className="flex gap-4">
                <span aria-hidden className="pt-0.5 font-mono text-secondary">{String(i + 1).padStart(2, "0")}</span>
                <span className="flex flex-col gap-1">
                  <span className="text-lg font-semibold">{step.title}</span>
                  <span className="text-secondary">{step.body}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {site.regionalCenters.length > 0 && (
        <section id="where" aria-labelledby="where-title" className="scroll-mt-4 py-14">
          <div className={`${SHELL} flex flex-wrap gap-x-10 gap-y-4`}>
            <Heading level={2} id="where-title" className="flex-[1_1_18rem]">{t.whereWeWork}</Heading>
            <div className="flex flex-[2_1_30rem] flex-col gap-3 text-lg">
              <p>{t.whereBody(site.regionalCenters.map((c) => c.name))}</p>
              {counties.length > 0 && (
                <p className="text-base text-secondary">
                  <span className="font-semibold text-base-content">{t.countiesServed}: </span>
                  {counties.join(", ")}
                </p>
              )}
              <p className="text-base text-secondary">{t.outsideArea}</p>
            </div>
          </div>
        </section>
      )}
    </>
  );
}
