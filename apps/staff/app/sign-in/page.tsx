import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { authWords } from "@tendline/i18n";
import { AuthFrame, safeNext, SignInForm } from "@tendline/ui/auth";
import { getBranding } from "@/lib/api";
import { currentUser } from "@/lib/session";

// Staff screens are English-only until the UI is translated (navigation.md §12).
const LANG = "en";
const HOME = "/today";

export const metadata: Metadata = { title: authWords(LANG).signInTitle, robots: { index: false } };

/** PLAT-01: staff sign-in. Someone already signed in goes straight on. */
export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string; out?: string }> }) {
  const { next, out } = await searchParams;
  const branding = await getBranding();
  if (!branding) notFound();
  if (await currentUser()) redirect(safeNext(next, HOME));
  const t = authWords(LANG);
  return (
    <AuthFrame branding={branding} poweredBy={t.poweredBy}>
      <SignInForm agency={branding.displayName} lang={LANG} next={safeNext(next, HOME)} signedOut={out === "1"} />
    </AuthFrame>
  );
}
