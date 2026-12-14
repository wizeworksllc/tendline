import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { idleMinutesFrom } from "@tendline/contracts";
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
  return (
    <AuthFrame branding={TENDLINE} lang={LANG} help={false} credit={false}>
      <SignInForm agency={TENDLINE.displayName} lang={LANG} next={safeNext(next, HOME)} out={out} idleMinutes={idleMinutesFrom(process.env)} lede="For Tendline operators. Agency staff sign in on their agency's own address." />
    </AuthFrame>
  );
}
