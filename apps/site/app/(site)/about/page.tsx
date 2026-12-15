import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Heading } from "@wizeworks/silicaui-react";
import type { WebsitePoint } from "@tendline/contracts";
import type { Lang } from "@tendline/i18n";
import { Check } from "@tendline/ui/icons";
import { TeamGrid } from "@/components/team-grid";
import { getBranding, getSite } from "@/lib/api";
import { hasAbout } from "@/lib/about";
import { words } from "@/lib/lang";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await words();
  return { title: t.aboutUs };
}

const SHELL = "mx-auto w-full max-w-6xl px-5 sm:px-8";
const paragraphs = (text: string | undefined) => (text ?? "").split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);

/** A heading on the left and its content on the right on a wide screen; one under the other on a phone. */
function Part({ id, title, children, className = "" }: { id: string; title: string; children: React.ReactNode; className?: string }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={`scroll-mt-4 py-12 sm:py-16 ${className}`}>
      <div className={`${SHELL} grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,2.1fr)] lg:gap-16`}>
        <Heading level={2} id={`${id}-title`} className="text-balance">{title}</Heading>
        {children}
      </div>
    </section>
  );
}

/** Values, or ways the agency is different: a title and a sentence each, two or three to a row. */
function Points({ points, lang, mark }: { points: WebsitePoint[]; lang: Lang; mark?: boolean }) {
  return (
    <ul className="grid gap-x-10 gap-y-7 sm:grid-cols-2">
      {points.map((p, i) => (
        <li key={i} className="flex gap-3 border-t border-base-300 pt-5">
          {mark && <Check aria-hidden className="mt-1 size-5 shrink-0 text-primary" />}
          <span className="flex flex-col gap-1">
            <span className="text-lg font-semibold">{p.title[lang]}</span>
            {p.body && <span className="text-secondary">{p.body[lang]}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * WEB-14: who the agency is: its story, its mission, what it believes, how it
 * is different, and its team (WEB-09). A part the agency left empty is left
 * off the page; with nothing to show, there is no page.
 */
export default async function AboutPage() {
  const [site, branding, { lang, t }] = await Promise.all([getSite(), getBranding(), words()]);
  if (!hasAbout(site)) notFound();
  const { about, team } = site.website;
  const teamBlock = site.website.blocks.find((b) => b.kind === "team");
  const story = paragraphs(about.story?.[lang]);

  return (
    <>
      <section className="border-b border-base-300 bg-base-100 py-10 sm:py-14">
        <div className={`${SHELL} flex max-w-6xl flex-col gap-2.5`}>
          <Heading level={1} className="max-w-3xl text-balance">{t.aboutTitle(branding!.displayName)}</Heading>
          <p className="max-w-3xl text-lg text-secondary">{about.intro?.[lang] ?? t.aboutLede}</p>
        </div>
      </section>

      {story.length > 0 && (
        <Part id="story" title={t.ourStory}>
          <div className="flex max-w-prose flex-col gap-4 text-lg">
            {story.map((p, i) => <p key={i}>{p}</p>)}
          </div>
        </Part>
      )}

      {about.mission && (
        <Part id="mission" title={t.ourMission} className="bg-primary text-primary-content">
          <p className="max-w-3xl text-2xl text-balance sm:text-3xl">{about.mission[lang]}</p>
        </Part>
      )}

      {about.values.length > 0 && (
        <Part id="values" title={t.ourValues}>
          <Points points={about.values} lang={lang} />
        </Part>
      )}

      {about.different.length > 0 && (
        <Part id="different" title={t.howDifferent} className="border-t border-base-300">
          <Points points={about.different} lang={lang} mark />
        </Part>
      )}

      {team.length > 0 && (
        <section id="team" aria-labelledby="team-title" className="scroll-mt-4 border-t border-base-300 bg-base-100 py-12 sm:py-16">
          <div className={`${SHELL} flex flex-col gap-8`}>
            <div className="flex flex-wrap items-end gap-x-14 gap-y-3">
              <Heading level={2} id="team-title" className="flex-[1_1_24rem] text-balance">{teamBlock?.title?.[lang] ?? t.teamTitle}</Heading>
              <p className="flex-[1_1_20rem] text-secondary">{teamBlock?.body?.[lang] ?? t.teamBody}</p>
            </div>
            <TeamGrid team={team} lang={lang} />
          </div>
        </section>
      )}
    </>
  );
}
