import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { idleMinutesFrom } from "@tendline/contracts";
import { authWords } from "@tendline/i18n";
import { AuthFrame, safeNext, SignInForm } from "@tendline/ui/auth";
import { getBranding } from "@/lib/api";
import { staffLang } from "@/lib/lang";
import { currentUser } from "@/lib/session";

const HOME = "/today";

export async function generateMetadata(): Promise<Metadata> {
  return { title: authWords(await staffLang()).signInTitle, robots: { index: false } };
}

/** PLAT-01: staff sign-in. Someone already signed in goes straight on. */
export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string; out?: string }> }) {
  const { next, out } = await searchParams;
  const branding = await getBranding();
  if (!branding) notFound();
  if (await currentUser()) redirect(safeNext(next, HOME));
  const lang = await staffLang();
  return (
    <AuthFrame app="staff" branding={branding} lang={lang} phoneApp={branding.fieldApp} languageBack={`/sign-in${next ? `?next=${encodeURIComponent(next)}` : ""}`}>
      <SignInForm agency={branding.displayName} lang={lang} next={safeNext(next, HOME)} out={out} idleMinutes={idleMinutesFrom(process.env)} />
    </AuthFrame>
  );
}
