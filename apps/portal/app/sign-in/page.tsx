import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { CODE_MINUTES } from "@tendline/contracts";
import { AuthFrame, safeNext } from "@tendline/ui/auth";
import { LanguageLink } from "@/components/top-bar";
import { getBranding } from "@/lib/api";
import { words } from "@/lib/lang";
import { currentPerson } from "@/lib/session";
import { CodeSignIn } from "./code-sign-in";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await words();
  return { title: t.signInTitle };
}

/** PORTAL-01: sign in with a code sent to the person's email. Someone already signed in goes straight on. */
export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string; out?: string; ended?: string }> }) {
  const { next, out, ended } = await searchParams;
  const branding = await getBranding();
  if (!branding) notFound();
  if (await currentPerson()) redirect(safeNext(next, "/"));
  const { lang, t } = await words();
  const back = `/sign-in${next ? `?next=${encodeURIComponent(next)}` : ""}`;
  const other = lang === "en" ? "es" : "en";
  return (
    <AuthFrame branding={branding} poweredBy={t.poweredBy} below={<LanguageLink to={other} label={t.otherLanguage} back={back} />}>
      <CodeSignIn
        agency={branding.displayName}
        lang={lang}
        minutes={CODE_MINUTES}
        next={safeNext(next, "/")}
        note={ended === "1" ? "ended" : out === "1" ? "out" : null}
      />
    </AuthFrame>
  );
}
