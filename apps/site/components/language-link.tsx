"use client";
import { usePathname } from "next/navigation";
import type { Lang } from "@tendline/i18n";

/** Switches the site to the other language and comes back to this page. */
export function LanguageLink({ to, label, className }: { to: Lang; label: string; className?: string }) {
  const path = usePathname();
  return (
    <a href={`/language?to=${to}&back=${encodeURIComponent(path)}`} lang={to} hrefLang={to} className={className}>
      {label}
    </a>
  );
}
