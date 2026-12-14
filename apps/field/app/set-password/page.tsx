import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { authWords } from "@tendline/i18n";
import { AuthFrame, checkSetPasswordLink, SetPasswordForm } from "@tendline/ui/auth";
import { API, getBranding, requestHost } from "@/lib/api";
import { fieldLang } from "@/lib/lang";

// The token is in the address: never sent on to another site, never indexed.
export async function generateMetadata(): Promise<Metadata> {
  return { title: authWords(await fieldLang()).setTitle, robots: { index: false }, referrer: "no-referrer" };
}

/** PLAT-01: set a password from an invite or a reset link. */
export default async function SetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  const LANG = await fieldLang();
  const branding = await getBranding();
  if (!branding) notFound();
  const link = await checkSetPasswordLink({ api: API, host: await requestHost(), from: (await headers()).get("x-forwarded-for"), token });
  return (
    <AuthFrame app="field" branding={branding} lang={LANG} languageBack={`/set-password${token ? `?token=${encodeURIComponent(token)}` : ""}`}>
      <SetPasswordForm lang={LANG} token={token ?? null} link={link} />
    </AuthFrame>
  );
}
