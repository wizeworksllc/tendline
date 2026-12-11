import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { authWords } from "@tendline/i18n";
import { AuthFrame, safeNext, SignOutLink, TwoStepSetup } from "@tendline/ui/auth";
import { apiRaw, getBranding, SIGN_IN_PATH } from "@/lib/api";
import { staffLang } from "@/lib/lang";

const HOME = "/today";

export async function generateMetadata(): Promise<Metadata> {
  return { title: authWords(await staffLang()).twoStepTitle, robots: { index: false } };
}

/**
 * PLAT-01: every staff member turns on two-step sign-in before they see any
 * client record. The API sends them here (403 MFA_REQUIRED) until they do.
 */
export default async function TwoStepPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  // Back to the page that sent them here once setup is done.
  const next = safeNext((await searchParams).next, HOME);
  const branding = await getBranding();
  if (!branding) notFound();
  const me = await apiRaw("/me");
  if (me.ok) redirect(next);
  if (me.status === 401) redirect(next === HOME ? SIGN_IN_PATH : `${SIGN_IN_PATH}?next=${encodeURIComponent(next)}`);
  const lang = await staffLang();
  const t = authWords(lang);
  return (
    <AuthFrame branding={branding} poweredBy={t.poweredBy} wide below={<SignOutLink label={t.signOut} />}>
      <TwoStepSetup lang={lang} home={next} />
    </AuthFrame>
  );
}
