import type { Metadata } from "next";
import { authWords } from "@tendline/i18n";
import { AuthFrame, ForgotForm } from "@tendline/ui/auth";
import { TENDLINE } from "@/lib/brand";

const LANG = "en";

export const metadata: Metadata = { title: authWords(LANG).forgotTitle, robots: { index: false } };

/** D-32: a link to set a new password, by email. */
export default function ForgotPasswordPage() {
  const t = authWords(LANG);
  return (
    <AuthFrame branding={TENDLINE} lang={LANG} panel="neutral" help={false} credit={false} below={<a href="/sign-in" className="link link-hover text-primary">{t.backToSignIn}</a>}>
      <ForgotForm lang={LANG} />
    </AuthFrame>
  );
}
