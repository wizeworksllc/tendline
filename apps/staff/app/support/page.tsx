import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Heading } from "@wizeworks/silicaui-react";
import { IDLE_OUT, idleMinutesFrom } from "@tendline/contracts";
import { staffWords } from "@tendline/i18n";
import { AuthFrame } from "@tendline/ui/auth";
import { getBranding } from "@/lib/api";
import { staffLang } from "@/lib/lang";
import { EnterSupport } from "./enter";

export async function generateMetadata(): Promise<Metadata> {
  return { title: staffWords(await staffLang()).visits.support.title, robots: { index: false } };
}

/**
 * TEN-10, D-32: where the console's "Open the agency" link lands, and where
 * support goes after leaving: by the Leave button, or after the idle limit (PLAT-01).
 */
export default async function SupportPage({ searchParams }: { searchParams: Promise<{ left?: string; out?: string }> }) {
  const { left, out } = await searchParams;
  const [branding, lang] = await Promise.all([getBranding(), staffLang()]);
  if (!branding) notFound();
  const t = staffWords(lang).visits.support;
  return (
    <AuthFrame app="staff" branding={branding} lang={lang} help={false}>
      {out === IDLE_OUT ? (
        <div className="flex flex-col gap-1.5">
          <Heading level={1} size={4}>{t.idle(branding.displayName)}</Heading>
          <p className="text-sm text-secondary">
            {t.idleText(idleMinutesFrom(process.env))}
          </p>
        </div>
      ) : left === "1" || out === "1" ? (
        <div className="flex flex-col gap-1.5">
          <Heading level={1} size={4}>{t.left(branding.displayName)}</Heading>
          <p className="text-sm text-secondary">
            {t.leftText}
          </p>
        </div>
      ) : (
        <EnterSupport agency={branding.displayName} />
      )}
    </AuthFrame>
  );
}
