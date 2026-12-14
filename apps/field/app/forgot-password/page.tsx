import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { authWords } from "@tendline/i18n";
import { AuthFrame, ForgotForm } from "@tendline/ui/auth";
import { getBranding } from "@/lib/api";
import { fieldLang } from "@/lib/lang";


export async function generateMetadata(): Promise<Metadata> {
  return { title: authWords(await fieldLang()).forgotTitle, robots: { index: false } };
}

/** PLAT-01: a link to set a new password, by email. */
export default async function ForgotPasswordPage() {
  const LANG = await fieldLang();
  const branding = await getBranding();
  if (!branding) notFound();
  const t = authWords(LANG);
  return (
    <AuthFrame app="field" branding={branding} lang={LANG} languageBack="/forgot-password" below={<a href="/sign-in" className="link link-hover text-primary">{t.backToSignIn}</a>}>
      <ForgotForm lang={LANG} />
    </AuthFrame>
  );
}
