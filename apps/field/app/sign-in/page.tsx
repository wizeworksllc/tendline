import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { authWords } from "@tendline/i18n";
import { AuthFrame, safeNext, SignInForm } from "@tendline/ui/auth";
import { getBranding } from "@/lib/api";
import { fieldLang } from "@/lib/lang";
import { currentUser } from "@/lib/session";

export async function generateMetadata(): Promise<Metadata> {
  return { title: authWords(await fieldLang()).signInTitle, robots: { index: false } };
}

/** PLAT-01: consultant sign-in. Someone already signed in goes straight on. */
export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string; out?: string }> }) {
  const LANG = await fieldLang();
  const { next, out } = await searchParams;
  const branding = await getBranding();
  if (!branding) notFound();
  if (await currentUser()) redirect(safeNext(next, "/"));
  return (
    <AuthFrame app="field" branding={branding} lang={LANG} languageBack={`/sign-in${next ? `?next=${encodeURIComponent(next)}` : ""}`}>
      <SignInForm agency={branding.displayName} lang={LANG} next={safeNext(next, "/")} out={out} />
    </AuthFrame>
  );
}
