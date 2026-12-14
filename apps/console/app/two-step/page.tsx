import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { authWords } from "@tendline/i18n";
import { AuthFrame, safeNext, SignOutLink, TwoStepSetup } from "@tendline/ui/auth";
import { apiRaw, SIGN_IN_PATH } from "@/lib/api";
import { HOME, TENDLINE } from "@/lib/brand";

const LANG = "en";

export const metadata: Metadata = { title: authWords(LANG).twoStepTitle, robots: { index: false } };

/** D-32: every operator turns on two-step sign-in before the console shows anything. */
export default async function TwoStepPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next, HOME);
  const me = await apiRaw("/platform/me");
  if (me.ok) redirect(next);
  if (me.status === 401) redirect(next === HOME ? SIGN_IN_PATH : `${SIGN_IN_PATH}?next=${encodeURIComponent(next)}`);
  const t = authWords(LANG);
  return (
    <AuthFrame branding={TENDLINE} lang={LANG} panel="neutral" help={false} credit={false} wide below={<SignOutLink label={t.signOut} />}>
      <TwoStepSetup lang={LANG} home={next} />
    </AuthFrame>
  );
}
