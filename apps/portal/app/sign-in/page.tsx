import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { CODE_MINUTES, IDLE_OUT, idleMinutesFrom } from "@tendline/contracts";
import { Heading } from "@wizeworks/silicaui-react";
import { AuthFrame, safeNext } from "@tendline/ui/auth";
import { PhoneCall } from "@tendline/ui/icons";
import { CrisisLineText } from "@/components/top-bar";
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
  const crisis = branding.crisisLineNumber;
  // On the page in the agency's colour under the card; on the coloured panel in the panel's own text colour (D-60).
  const crisisLink = (tone: string) =>
    crisis && (
      <a href={telHref(crisis)} className={`link link-hover inline-flex min-h-11 items-center gap-2 font-semibold ${tone}`}>
        <PhoneCall aria-hidden className="size-4.5" />
        <CrisisLineText words={t.crisisLine} phone={crisis} />
      </a>
    );
  return (
    <AuthFrame app="portal"
      branding={branding}
      lang={lang}
      languageBack={back}
      below={
        crisis && (
          <div className="flex flex-col items-center lg:hidden">
            <span className="font-semibold">{t.helpNow}</span>
            {crisisLink("text-primary")}
            <span className="text-secondary">{t.helpNowBody}</span>
          </div>
        )
      }
      aside={
        <>
          <div className="flex flex-col gap-1.5">
            <Heading level={2} size={6} className="text-current">{t.noPasswordTitle}</Heading>
            <p>{t.noPasswordBody}</p>
          </div>
          {crisis && (
            <div className="flex flex-col gap-1.5">
              <Heading level={2} size={6} className="text-current">{t.helpNow}</Heading>
              <span className="-my-2">{crisisLink("text-current")}</span>
              <p>{t.helpNowBody}</p>
            </div>
          )}
        </>
      }
    >
      <CodeSignIn
        textOn={textOn}
        agency={branding.displayName}
        lang={lang}
        minutes={CODE_MINUTES}
        idleMinutes={idleMinutesFrom(process.env)}
        next={safeNext(next, "/")}
        note={ended === "1" ? "ended" : out === IDLE_OUT ? "idle" : out === "1" ? "out" : null}
      />
    </AuthFrame>
  );
}
