import type { Metadata } from "next";
import { authWords } from "@tendline/i18n";
import { AuthFrame, SetPasswordForm } from "@tendline/ui/auth";
import { TENDLINE } from "@/lib/brand";

const LANG = "en";

// The token is in the address: never sent on to another site, never indexed.
export const metadata: Metadata = { title: authWords(LANG).setTitle, robots: { index: false }, referrer: "no-referrer" };

/** D-32: set a password from a reset link. */
export default async function SetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  const t = authWords(LANG);
  return (
    <AuthFrame branding={TENDLINE} poweredBy={t.poweredBy} credit={false}>
      <SetPasswordForm lang={LANG} token={token ?? null} />
    </AuthFrame>
  );
}
