import type { Metadata } from "next";
import { headers } from "next/headers";
import { authWords } from "@tendline/i18n";
import { AuthFrame, checkSetPasswordLink, SetPasswordForm } from "@tendline/ui/auth";
import { API, requestHost } from "@/lib/api";
import { TENDLINE } from "@/lib/brand";

const LANG = "en";

// The token is in the address: never sent on to another site, never indexed.
export const metadata: Metadata = { title: authWords(LANG).setTitle, robots: { index: false }, referrer: "no-referrer" };

/** D-32: set a password from a reset link. */
export default async function SetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  const link = await checkSetPasswordLink({ api: API, host: await requestHost(), from: (await headers()).get("x-forwarded-for"), token });
  return (
    <AuthFrame branding={TENDLINE} lang={LANG} help={false} credit={false}>
      <SetPasswordForm lang={LANG} token={token ?? null} link={link} />
    </AuthFrame>
  );
}
