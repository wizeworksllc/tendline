import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { authWords } from "@tendline/i18n";
import { AuthFrame, ForgotForm } from "@tendline/ui/auth";
import { getBranding } from "@/lib/api";

const LANG = "en";

export const metadata: Metadata = { title: authWords(LANG).forgotTitle, robots: { index: false } };

/** PLAT-01: a link to set a new password, by email. */
export default async function ForgotPasswordPage() {
  const branding = await getBranding();
  if (!branding) notFound();
  const t = authWords(LANG);
  return (
    <AuthFrame branding={branding} poweredBy={t.poweredBy} below={<a href="/sign-in" className="link link-hover text-primary">{t.backToSignIn}</a>}>
      <ForgotForm lang={LANG} />
    </AuthFrame>
  );
}
