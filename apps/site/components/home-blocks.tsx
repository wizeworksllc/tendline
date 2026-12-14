// WEB-10: the home page sections, in the agency's order. Each section uses the
// agency's own words where it wrote some, and the default words where it did
// not. A section with nothing to show leaves itself off the page.
import { takesReferrals } from "@/lib/referral";
import Link from "next/link";
import { Card, CardBody, Heading } from "@wizeworks/silicaui-react";
import {
  AUDIENCES,
  SERVICE_PHOTO_SLOT,
  sitePhotoWidths,
  type Audience,
  type Branding,
  type ContentSummary,
  type LocalText,
  type PublicSite,
  type SiteImage,
  type SiteImageSlot,
  type WebsiteBlock,
} from "@tendline/contracts";
import type { Lang, SiteWords, Terms } from "@tendline/i18n";
import { initials } from "@tendline/ui";
import { Check, PhoneCall } from "@tendline/ui/icons";
import { longDay, telHref } from "@/lib/format";
import { ResourceList } from "./resource-list";
import { ZipCheck } from "./zip-check";

export const SHELL = "mx-auto w-full max-w-6xl px-5 sm:px-8";

/** Everything a section may need. */
export interface BlockContext {
  site: PublicSite;
  branding: Branding;
  t: SiteWords;
  terms: Terms;
  lang: Lang;
  /** The audience the visitor picked in "Who are you" (?for=). */
  audience: Audience;
  /** The newest public articles, read only when the section is on. */
  articles: ContentSummary[];
  portalHref: string | null;
}

const own = (text: LocalText | null, lang: Lang) => text?.[lang] ?? null;
const photoOf = (site: PublicSite, slot: SiteImageSlot) => site.website.images.find((i) => i.slot === slot) ?? null;

/** WEB-08: an agency photo at the width the screen needs, kept at upload. The agency described it in both languages. */
function Photo({ image, lang, sizes, className, first }: { image: SiteImage; lang: Lang; sizes: string; className: string; first?: boolean }) {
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

/** A section heading with its text beside it on a wide screen, under it on a phone. */
function SectionHead({ id, title, body }: { id: string; title: string; body: string | null }) {
  return (
    <div className="flex flex-wrap items-end gap-x-14 gap-y-3">
      <Heading level={2} id={id} className="flex-[1_1_24rem] text-balance">{title}</Heading>
      {body && <p className="flex-[1_1_20rem] text-secondary">{body}</p>}
    </div>
  );
}

/** WEB-01: who the agency serves, the referral button, the crisis line and the home page photo. Always first. */
function Hero({ block, ctx }: { block: WebsiteBlock; ctx: BlockContext }) {
  const { t, lang, site, branding } = ctx;
  const crisisLine = branding.crisisLineNumber ?? null;
  const hero = photoOf(site, "hero");
  return (
    <section className="border-b border-base-300 bg-base-100 py-8 sm:py-20">
      <div className={`${SHELL} grid items-center gap-8 sm:gap-10 ${hero ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)]" : ""}`}>
        <div className={`flex flex-wrap items-end gap-8 sm:gap-10 ${hero ? "lg:flex-col lg:items-stretch" : ""}`}>
          <div className={`flex max-w-3xl flex-[999_1_32rem] flex-col gap-5 ${hero ? "lg:flex-none" : ""}`}>
            <Heading level={1} size="display-3" className="text-balance">{own(block.title, lang) ?? (takesReferrals(site) ? t.heroTitle : t.heroTitleNoCenters)}</Heading>
            <p className="text-lg text-secondary sm:text-xl">{own(block.body, lang) ?? t.heroBody}</p>
            <div className="flex flex-wrap gap-3">
              {takesReferrals(site) && <Link href="/referral" className="btn btn-primary btn-lg">{t.makeReferral}</Link>}
              {site.services.length > 0 && site.website.blocks.some((b) => b.kind === "services" && b.enabled) && (
                <Link href="#services" className="btn btn-lg">{t.whatWeDo}</Link>
              )}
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
          <Photo image={hero} lang={lang} first sizes="(min-width: 1024px) 45vw, 100vw" className="aspect-[5/4] w-full rounded-[1.75rem_1.75rem_1.75rem_7.5rem]" />
        )}
      </div>
    </section>
  );
}

/** WEB-10: up to four short facts the agency wrote, under the top section. */
function Facts({ block, ctx }: { block: WebsiteBlock; ctx: BlockContext }) {
  if (block.facts.length === 0) return null;
  return (
    <section aria-label={ctx.t.factsLabel} className="border-b border-base-300 bg-base-100">
      <ul className={`${SHELL} grid sm:grid-cols-2 lg:grid-cols-4`}>
        {block.facts.map((f, i) => (
          <li key={i} className="flex flex-col gap-1 border-base-300 py-6 max-sm:not-first:border-t sm:py-8 sm:pr-6 sm:nth-[n+3]:border-t lg:not-first:border-l lg:not-first:pl-6 lg:nth-[n+3]:border-t-0">
            <span className="text-2xl font-semibold">{f.value[ctx.lang]}</span>
            <span className="text-secondary">{f.label[ctx.lang]}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** WEB-10: one view for each kind of visitor. Each view has its own address (?for=), so it works with no script. */
function Audiences({ block, ctx }: { block: WebsiteBlock; ctx: BlockContext }) {
  const { t, terms, lang, site } = ctx;
  // An agency that takes no referral has no coordinator or family view: only programs.
  const shown: readonly Audience[] = takesReferrals(site) ? AUDIENCES : AUDIENCES.filter((a) => a === "program");
  const audience = shown.includes(ctx.audience) ? ctx.audience : shown[0]!;
  const view = t.audienceView[audience];
  const mine = block.audiences.find((a) => a.audience === audience);
  const action =
    audience === "coordinator"
      ? { href: "/referral", text: view.action }
      : audience === "family"
        ? ctx.portalHref && { href: ctx.portalHref, text: view.action }
        : site.mainPhone && { href: telHref(site.mainPhone), text: view.action };
  return (
    <section id="who" aria-labelledby="who-title" className="scroll-mt-4 bg-primary py-14 text-primary-content sm:py-20">
      <div className={`${SHELL} flex flex-col gap-8`}>
        <Heading level={2} id="who-title" className="max-w-3xl text-balance">{own(block.title, lang) ?? t.whoTitle}</Heading>
        {shown.length > 1 && <nav aria-label={own(block.title, lang) ?? t.whoTitle}>
          <div className="flex flex-wrap gap-2.5">
            {shown.map((a) => (
              <Link
                key={a}
                href={a === "coordinator" ? "/#who" : `/?for=${a}#who`}
                scroll={false}
                aria-current={a === audience ? "page" : undefined}
                className={`btn btn-lg rounded-full border-2 no-underline ${a === audience ? "border-base-100 bg-base-100 text-primary" : "border-primary-content/45 bg-transparent text-primary-content hover:border-primary-content"}`}
              >
                {terms.audience[a]}
              </Link>
            ))}
          </div>
        </nav>}
        <div className="flex flex-wrap gap-x-14 gap-y-10 rounded-box bg-base-100 p-6 text-base-content sm:p-11">
          <div className="flex flex-[1_1_22rem] flex-col items-start gap-4">
            <Heading level={3} size={2} className="text-balance">{own(mine?.title ?? null, lang) ?? view.title}</Heading>
            <p className="text-secondary">{own(mine?.body ?? null, lang) ?? view.body}</p>
            {action && (
              <a href={action.href} className="btn btn-primary btn-lg">{action.text}</a>
            )}
          </div>
          <ol className="flex flex-[1_1_24rem] flex-col gap-5">
            {view.steps.filter((s) => !s.crisis || ctx.branding.crisisLineNumber).map((s, i) => (
              <li key={s.title} className="flex gap-4">
                <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/10 font-bold text-primary">{i + 1}</span>
                <span className="flex flex-col gap-0.5">
                  <span className="text-lg font-semibold">{s.title}</span>
                  <span className="text-secondary">{s.body}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

/** How many cards share a row, by how many services the agency offers: never a row two-thirds empty. */
const SERVICE_GRID: Record<number, string> = { 1: "max-w-xl", 2: "sm:grid-cols-2" };

/**
 * WEB-01, WEB-08: each service the agency is vendored for, as one card in a
 * row: its photo when the agency uploaded one, its name, one sentence, and its
 * service code in small text for the Service Coordinators who look for it.
 */
function Services({ block, ctx }: { block: WebsiteBlock; ctx: BlockContext }) {
  const { t, terms, lang, site } = ctx;
  if (site.services.length === 0) return null;
  return (
    <section id="services" aria-labelledby="services-title" className="scroll-mt-4 py-14 sm:py-20">
      <div className={`${SHELL} flex flex-col gap-8 sm:gap-10`}>
        <SectionHead id="services-title" title={own(block.title, lang) ?? t.whatWeDo} body={own(block.body, lang)} />
        <ul className={`grid gap-4 sm:gap-5 ${SERVICE_GRID[site.services.length] ?? "sm:grid-cols-2 lg:grid-cols-3"}`}>
          {site.services.map((s) => {
            const photo = photoOf(site, SERVICE_PHOTO_SLOT[s.kind]);
            return (
              <li key={s.kind} className="flex">
                <Card className="flex-1">
                  {photo && (
                    <figure>
                      <Photo image={photo} lang={lang} sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 100vw" className="aspect-[4/3] w-full" />
                    </figure>
                  )}
                  <CardBody className="gap-2.5">
                    <Heading level={3} size={4}>{terms.serviceLong[s.kind]}</Heading>
                    <p className="flex-1 text-secondary">{t.serviceAbout[s.kind]}</p>
                    <span className="flex items-center gap-1.5 pt-1 text-sm text-secondary">
                      <Check aria-hidden className="size-4 shrink-0 text-primary" />
                      {t.serviceCodes(s.codes)}
                    </span>
                  </CardBody>
                </Card>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/** WEB-09: the people the agency shows, with portraits or initials. */
function Team({ block, ctx }: { block: WebsiteBlock; ctx: BlockContext }) {
  const { t, lang, site } = ctx;
  if (site.website.team.length === 0) return null;
  return (
    <section id="team" aria-labelledby="team-title" className="scroll-mt-4 border-y border-base-300 bg-base-100 py-14 sm:py-20">
      <div className={`${SHELL} flex flex-col gap-8`}>
        <SectionHead id="team-title" title={own(block.title, lang) ?? t.teamTitle} body={own(block.body, lang) ?? t.teamBody} />
        <ul className="grid grid-cols-2 gap-x-5 gap-y-7 md:grid-cols-3 lg:grid-cols-4">
          {site.website.team.map((m) => (
            <li key={m.staffId} className="flex flex-col gap-3">
              {/* The person's portrait, or their initials until the agency uploads one. Named in the text below. */}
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
  );
}

/** WEB-01: the three steps of a referral. */
function How({ block, ctx }: { block: WebsiteBlock; ctx: BlockContext }) {
  const { t, lang } = ctx;
  if (!takesReferrals(ctx.site)) return null;
  return (
    <section aria-labelledby="how-title" className="border-y border-base-300 bg-base-100 py-14 sm:py-16">
      <div className={`${SHELL} flex flex-wrap gap-10`}>
        <div className="flex flex-[1_1_18rem] flex-col items-start gap-4">
          <Heading level={2} id="how-title">{own(block.title, lang) ?? t.howReferralsWork}</Heading>
          <p className="text-secondary">{own(block.body, lang) ?? t.howReferralsBody}</p>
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
  );
}

/** WEB-01: the Regional Centers and counties the agency works with. */
function Area({ block, ctx }: { block: WebsiteBlock; ctx: BlockContext }) {
  const { t, lang, site } = ctx;
  const zips = site.website.serviceZips;
  if (site.regionalCenters.length === 0 && zips.length === 0) return null;
  const counties = [...new Set(site.regionalCenters.flatMap((c) => c.counties))];
  const words = (
    <div className="flex flex-col gap-3 text-lg">
      {own(block.body, lang) && <p>{own(block.body, lang)}</p>}
      {site.regionalCenters.length > 0 && <p>{t.whereBody(site.regionalCenters.map((c) => c.name))}</p>}
      {counties.length > 0 && (
        <p className="text-base text-secondary">
          <span className="font-semibold text-base-content">{t.countiesServed}: </span>
          {counties.join(", ")}
        </p>
      )}
      {zips.length === 0 && <p className="text-base text-secondary">{t.outsideArea}</p>}
    </div>
  );
  return (
    <section id="where" aria-labelledby="where-title" className="scroll-mt-4 py-14">
      {zips.length === 0 ? (
        <div className={`${SHELL} flex flex-wrap gap-x-10 gap-y-4`}>
          <Heading level={2} id="where-title" className="flex-[1_1_18rem]">{own(block.title, lang) ?? t.whereWeWork}</Heading>
          <div className="flex-[2_1_30rem]">{words}</div>
        </div>
      ) : (
        <div className={`${SHELL} flex flex-wrap items-start gap-x-14 gap-y-8`}>
          <div className="flex flex-[1.3_1_24rem] flex-col gap-4">
            <Heading level={2} id="where-title">{own(block.title, lang) ?? t.whereWeWork}</Heading>
            {words}
          </div>
          {/* WEB-12: checked in the browser; the ZIP code typed is not sent anywhere. */}
          <div className="flex-[1_1_20rem]">
            <ZipCheck
              zips={zips}
              words={{ title: t.zipTitle, body: t.zipBody, label: t.zipLabel, check: t.zipCheck, yes: t.zipYes, no: t.zipNo(site.mainPhone), invalid: t.zipInvalid }}
            />
          </div>
        </div>
      )}
    </section>
  );
}

// slop-ok: class names for three cards in a row (the mockup), not a value list
const ARTICLE_LOOK = ["bg-primary text-primary-content", "bg-primary/10 text-base-content", "border border-base-300 bg-base-100 text-base-content"];

/**
 * WEB-10, CONTENT-08: the three newest articles the agency posted for the
 * public, as three cards in a row. With one or two, the row would stand mostly
 * empty, so they show as the list on /resources instead.
 */
function Articles({ block, ctx }: { block: WebsiteBlock; ctx: BlockContext }) {
  const { t, terms, lang, articles, branding } = ctx;
  if (articles.length === 0) return null;
  return (
    <section aria-labelledby="articles-title" className="py-14 sm:py-16">
      <div className={`${SHELL} flex flex-col gap-6`}>
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <Heading level={2} id="articles-title">{own(block.title, lang) ?? t.fromAgency(branding.displayName)}</Heading>
          <Link href="/resources" className="font-semibold">{t.allArticles}</Link>
        </div>
        {articles.length < 3 ? (
          <ResourceList items={articles} t={t} terms={terms} lang={lang} />
        ) : (
        <ul className="grid gap-4 md:grid-cols-3">
          {articles.slice(0, 3).map((a, i) => (
            <li key={a.id}>
              <Link href={`/resources/${a.id}`} className={`flex h-full min-h-48 flex-col justify-between gap-8 rounded-box p-6 no-underline hover:opacity-95 ${ARTICLE_LOOK[i]}`}>
                <span className="text-xl leading-snug font-semibold">{a.title}</span>
                <span className="text-sm">
                  {terms.contentKind[a.kind]} · {longDay(a.publishedOn, lang)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
        )}
      </div>
    </section>
  );
}

/** WEB-11: the open roles, up to three, with a link to all of them. */
function Careers({ block, ctx }: { block: WebsiteBlock; ctx: BlockContext }) {
  const { t, terms, lang, site } = ctx;
  if (site.website.roles.length === 0) return null;
  return (
    <section id="careers" aria-labelledby="careers-title" className="scroll-mt-4 bg-neutral py-14 text-neutral-content sm:py-20">
      <div className={`${SHELL} flex flex-wrap items-center gap-x-18 gap-y-10`}>
        <div className="flex flex-[1_1_22rem] flex-col items-start gap-4">
          <Heading level={2} id="careers-title" className="text-balance">{own(block.title, lang) ?? t.careersTitle}</Heading>
          <p className="opacity-85">{own(block.body, lang) ?? t.careersBody}</p>
          <Link href="/careers" className="btn btn-lg">{t.seeOpenRoles}</Link>
        </div>
        <ul className="flex flex-[1_1_24rem] flex-col">
          {site.website.roles.slice(0, 3).map((r) => (
            <li key={r.id} className="border-t border-neutral-content/25 last:border-b">
              <Link href={`/careers/${r.id}`} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-5 text-neutral-content no-underline hover:opacity-90">
                <span className="text-lg font-semibold">{r.title[lang]}</span>
                <span className="opacity-80">{`${r.area[lang]} · ${terms.jobSchedule[r.schedule]}`}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const RENDER: Record<WebsiteBlock["kind"], (p: { block: WebsiteBlock; ctx: BlockContext }) => React.ReactNode> = {
  hero: Hero,
  facts: Facts,
  audiences: Audiences,
  services: Services,
  team: Team,
  how: How,
  area: Area,
  articles: Articles,
  careers: Careers,
};

/** The sections that are on, in the agency's order. */
export function HomeBlocks({ ctx }: { ctx: BlockContext }) {
  return (
    <>
      {ctx.site.website.blocks
        .filter((b) => b.enabled)
        .map((b) => {
          const Render = RENDER[b.kind];
          return <Render key={b.kind} block={b} ctx={ctx} />;
        })}
    </>
  );
}
