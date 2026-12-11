import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { authWords } from "@tendline/i18n";
import { AuthFrame, safeNext, SignInForm } from "@tendline/ui/auth";
import { currentOperator } from "@/lib/api";
import { HOME, TENDLINE } from "@/lib/brand";

const LANG = "en";

export const metadata: Metadata = { title: authWords(LANG).signInTitle, robots: { index: false } };

/** D-32: operator sign-in. Only a Tendline operator gets a session on this address. */
export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string; out?: string }> }) {
  const { next, out } = await searchParams;
  if (await currentOperator()) redirect(safeNext(next, HOME));
  const t = authWords(LANG);
  return (
    <AuthFrame branding={TENDLINE} poweredBy={t.poweredBy} credit={false}>
      <SignInForm agency={TENDLINE.displayName} lang={LANG} next={safeNext(next, HOME)} signedOut={out === "1"} lede="For Tendline operators. Agency staff sign in on their agency's own address." />
    </AuthFrame>
  );
}
