import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card, CardBody, Heading } from "@wizeworks/silicaui-react";
import type { ContentShelf, ContentSummary } from "@tendline/contracts";
import { CallForHelp } from "@tendline/ui/call-for-help";
import { Mail, PhoneCall } from "@tendline/ui/icons";
import { ContentPanel } from "@/components/content-panel";
import { LanguageLink, PAGE, READING, TopBar } from "@/components/top-bar";
import { api, getBranding } from "@/lib/api";
import { telHref } from "@/lib/format";
import { words } from "@/lib/lang";
import { signedIn } from "@/lib/session";
import { SignOutButton } from "./sign-out-button";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await words(await signedIn());
  return { title: t.helpTitle };
}

/** CONTENT-02: the agency's guides, in its own order (pinned first, then newest). A failed call leaves Common questions out. */
async function getGuides(): Promise<ContentSummary[]> {
  const res = await api("/portal/content");
  return res.ok ? ((await res.json()) as ContentShelf).items.filter((x) => x.kind === "article") : [];
}

/**
 * PORTAL-02: who to call, the person's account, and the agency's common questions (page review P13).
 * The three cards are one even row on a computer, two then one on a tablet, and stacked on a phone.
 * Sign out stays here: under 1024 px Help is where it is.
 */
export default async function HelpPage() {
  const me = await signedIn();
  const [branding, guides] = await Promise.all([getBranding(), getGuides()]);
  if (!branding) notFound();
  const { lang, t } = await words(me);
  const other = lang === "en" ? "es" : "en";

  return (
    <>
      <TopBar title={t.helpTitle} language={<LanguageLink to={other} label={t.otherLanguage} back="/help" />} className={READING} />
      <main className={`${PAGE} ${READING} flex flex-col gap-4 md:gap-5`}>
        <div className="flex flex-col gap-3.5 md:grid md:grid-cols-2 md:gap-5 xl:grid-cols-3">
          {/* The plan page's card: the crisis line with its number, and 911, which the note names. */}
          <CallForHelp crisisLine={branding.crisisLineNumber} people={[]} note={t.crisisHelp} className="h-full" t={t.callHelp} />

          {(branding.supportPhone || branding.supportEmail) && (
            <Card className="h-full">
              <CardBody className="gap-3">
                <Heading level={2} size={6}>{t.office}</Heading>
                <p className="text-sm text-secondary">{t.officeHelp}</p>
                <div className="flex flex-col gap-2">
                  {branding.supportPhone && (
                    /* As the crisis line: the words in the button, the number on a line under them, at every width. */
                    <a href={telHref(branding.supportPhone)} className="btn btn-lg btn-block h-auto min-h-12 justify-start py-2 text-left whitespace-normal">
                      <PhoneCall aria-hidden className="shrink-0" />
                      <span className="flex flex-col">
                        <span>{t.callOffice}</span>
                        <span className="text-sm font-normal whitespace-nowrap">{branding.supportPhone}</span>
                      </span>
                    </a>
                  )}
                  {branding.supportEmail && (
                    <a href={`mailto:${branding.supportEmail}`} className="btn btn-lg btn-block h-auto min-h-12 justify-start py-2">
                      <Mail aria-hidden className="shrink-0" />
                      {t.emailOffice}
                    </a>
                  )}
                </div>
              </CardBody>
            </Card>
          )}

          <Card className="h-full">
            <CardBody className="gap-2">
              <Heading level={2} size={6}>{t.account}</Heading>
              {/* The language switch is in the top bar (the header on a tablet or computer), as on every main screen. */}
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                <p className="min-w-0 text-sm break-words text-secondary">{t.signedInAs(me.email)}</p>
                <SignOutButton label={t.signOut} />
              </div>
            </CardBody>
          </Card>
        </div>

        {guides.length > 0 && (
          <ContentPanel id="common-questions" heading={t.commonQuestions} items={guides} from="help" seeAll={{ href: "/documents#shelf-guides", label: t.seeAllGuides(guides.length) }} />
        )}

        {branding.privacyUrl && (
          <a href={branding.privacyUrl} className="link link-hover self-center text-sm text-secondary">
            {t.privacy}
          </a>
        )}
        {/* From 1024 px the sidebar carries the credit. */}
        <p className="flex items-center justify-center gap-1.5 text-xs text-secondary lg:hidden">
          {t.poweredBy}
          <img src="/brand/tendline-horizontal.svg" alt="Tendline" width={78} height={14} />
        </p>
      </main>
    </>
  );
}
