import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card, CardBody, Heading } from "@wizeworks/silicaui-react";
import { Mail, PhoneCall } from "@tendline/ui/icons";
import { LanguageLink, PAGE, READING, TopBar } from "@/components/top-bar";
import { getBranding } from "@/lib/api";
import { telHref } from "@/lib/format";
import { words } from "@/lib/lang";
import { signedIn } from "@/lib/session";
import { SignOutButton } from "./sign-out-button";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await words(await signedIn());
  return { title: t.helpTitle };
}

/** PORTAL-02: who to call, and the person's account. */
export default async function HelpPage() {
  const me = await signedIn();
  const branding = await getBranding();
  if (!branding) notFound();
  const { lang, t } = await words(me);
  const other = lang === "en" ? "es" : "en";

  return (
    <>
      <TopBar title={t.helpTitle} language={<LanguageLink to={other} label={t.otherLanguage} back="/help" />} className={READING} />
      <main className={`${PAGE} ${READING} flex flex-col gap-3.5 md:gap-5`}>
        {/* One column on a phone; side by side from 768 px. */}
        <div className="flex flex-col gap-3.5 md:grid md:grid-cols-2 md:items-start md:gap-5 xl:grid-cols-3">
        {branding.crisisLineNumber && (
          <Card>
            <CardBody className="gap-3 px-4 py-3.5 md:px-5 md:py-4">
              <Heading level={2} size={6}>{t.callCrisis}</Heading>
              <p className="text-sm text-secondary">{t.crisisHelp}</p>
              <a href={telHref(branding.crisisLineNumber)} className="btn btn-primary btn-block btn-lg">
                <PhoneCall aria-hidden />
                {branding.crisisLineNumber}
              </a>
            </CardBody>
          </Card>
        )}

        {(branding.supportPhone || branding.supportEmail) && (
          <Card>
            <CardBody className="gap-3 px-4 py-3.5 md:px-5 md:py-4">
              <Heading level={2} size={6}>{t.office}</Heading>
              <p className="text-sm text-secondary">{t.officeHelp}</p>
              <div className="flex flex-col gap-2">
                {branding.supportPhone && (
                  /* The words and the number wrap as two pieces when a phone has no room for both. */
                  <a href={telHref(branding.supportPhone)} className="btn btn-block h-auto min-h-11 flex-wrap gap-x-2 gap-y-0 py-2">
                    <PhoneCall aria-hidden />
                    <span>{t.callOffice}</span>
                    <span className="whitespace-nowrap">{branding.supportPhone}</span>
                  </a>
                )}
                {branding.supportEmail && (
                  <a href={`mailto:${branding.supportEmail}`} className="btn btn-block">
                    <Mail aria-hidden />
                    {t.emailOffice}
                  </a>
                )}
              </div>
            </CardBody>
          </Card>
        )}

        <Card>
          <CardBody className="gap-2 px-4 py-3.5 md:px-5 md:py-4">
            <Heading level={2} size={6}>{t.account}</Heading>
            {/* The language switch is in the top bar (the header on a tablet or computer), as on every main screen. */}
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
              <p className="min-w-0 text-sm break-words text-secondary">{t.signedInAs(me.email)}</p>
              <SignOutButton label={t.signOut} />
            </div>
          </CardBody>
        </Card>
        </div>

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
