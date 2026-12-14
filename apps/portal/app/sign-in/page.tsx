import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { CODE_MINUTES, IDLE_OUT } from "@tendline/contracts";
import { Heading } from "@wizeworks/silicaui-react";
import { AuthFrame, safeNext } from "@tendline/ui/auth";
import { PhoneCall } from "@tendline/ui/icons";
import { CrisisLineText, LanguageLink } from "@/components/top-bar";
import { apiRaw, getBranding } from "@/lib/api";
import { telHref } from "@/lib/format";
import { words } from "@/lib/lang";
import { currentPerson } from "@/lib/session";
import { CodeSignIn } from "./code-sign-in";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await words();
  return { title: t.signInTitle };
}

/**
 * PORTAL-01: sign in with a code sent to the person's email. Someone already
 * signed in goes straight on. The crisis line is here too, for someone who
 * needs help and cannot sign in: under the card on a phone, in the side panel
 * from 1024 px.
 */
export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string; out?: string; ended?: string }> }) {
  const { next, out, ended } = await searchParams;
  const branding = await getBranding();
  if (!branding) notFound();
  // PORTAL-01: a code by text only where the agency has a text sender.
  const textOn = await apiRaw("/auth/text/available")
    .then(async (r) => (r.ok ? ((await r.json()) as { available: boolean }).available : false))
    .catch(() => false);
  if (await currentPerson()) redirect(safeNext(next, "/"));
  const { lang, t } = await words();
  const back = `/sign-in${next ? `?next=${encodeURIComponent(next)}` : ""}`;
  const other = lang === "en" ? "es" : "en";
  const crisis = branding.crisisLineNumber;
  const crisisLink = crisis && (
    <a href={telHref(crisis)} className="link link-hover inline-flex min-h-11 items-center gap-2 font-semibold text-primary">
      <PhoneCall aria-hidden className="size-4.5" />
      <CrisisLineText words={t.crisisLine} phone={crisis} />
    </a>
  );
  return (
    <AuthFrame
      branding={branding}
      poweredBy={t.poweredBy}
      below={
        <div className="flex flex-col items-center gap-3">
          {crisis && (
            <div className="flex flex-col items-center lg:hidden">
              <span className="font-semibold">{t.helpNow}</span>
              {crisisLink}
              <span className="text-secondary">{t.helpNowBody}</span>
            </div>
          )}
          <LanguageLink to={other} label={t.otherLanguage} back={back} />
        </div>
      }
      aside={
        <>
          <Heading level={2} size={6}>{t.noPasswordTitle}</Heading>
          <p className="text-sm text-secondary">{t.noPasswordBody}</p>
          {crisis && (
            <>
              <Heading level={2} size={6} className="mt-3">{t.helpNow}</Heading>
              <span className="-my-2">{crisisLink}</span>
              <p className="text-sm text-secondary">{t.helpNowBody}</p>
            </>
          )}
        </>
      }
    >
      <CodeSignIn
        textOn={textOn}
        agency={branding.displayName}
        lang={lang}
        minutes={CODE_MINUTES}
        next={safeNext(next, "/")}
        note={ended === "1" ? "ended" : out === IDLE_OUT ? "idle" : out === "1" ? "out" : null}
      />
    </AuthFrame>
  );
}
