import Link from "next/link";
import { Heading, Navbar } from "@wizeworks/silicaui-react";
import { ChevronLeft } from "@tendline/ui/icons";

/** A main screen's padding: clear of the dock on a phone, wider on a tablet or computer. */
export const PAGE = "px-5 pt-4 pb-28 md:px-8 md:pt-6 md:pb-12 lg:px-10";

/**
 * What this screen is. On a phone, a sticky top bar with the agency's mark
 * (or a way back) and the other language. From 768 px the header holds the
 * mark and the language, so this is the page's own heading.
 */
export function TopBar({ mark, back, title, language }: { mark?: React.ReactNode; back?: { href: string; label: string }; title: React.ReactNode; language?: React.ReactNode }) {
  return (
    <Navbar
      data-app-bar
      className="sticky top-0 z-20 min-h-15 gap-2.5 border-b border-base-300 bg-base-100 px-5 md:static md:min-h-0 md:border-0 md:bg-transparent md:px-8 md:pt-8 md:pb-0 lg:px-10"
    >
      {back ? <BackLink href={back.href} label={back.label} /> : mark && <span className="md:hidden">{mark}</span>}
      <Heading level={1} size={5} className="min-w-0 flex-1 truncate md:text-3xl md:whitespace-normal">
        {title}
      </Heading>
      {language && <span className="md:hidden">{language}</span>}
    </Navbar>
  );
}

/** The way back, a 44 px target. */
export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} aria-label={label} className="btn btn-ghost btn-square -ml-2.5 md:-ml-3">
      <ChevronLeft aria-hidden />
    </Link>
  );
}

/** The switch to the other language, written in that language. Comes back to the same page. */
export function LanguageLink({ to, label, back }: { to: "en" | "es"; label: string; back: string }) {
  return (
    <a href={`/language?to=${to}&back=${encodeURIComponent(back)}`} lang={to} className="link link-hover inline-flex min-h-11 items-center text-sm font-semibold text-primary">
      {label}
    </a>
  );
}
