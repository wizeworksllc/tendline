import Link from "next/link";
import { Heading, Navbar } from "@wizeworks/silicaui-react";
import { ChevronLeft } from "@tendline/ui/icons";

/** A main screen's padding: clear of the dock under 1024 px, wider on a tablet or computer. */
export const PAGE = "px-5 pt-4 pb-28 md:px-8 md:pt-6 lg:pb-12 lg:px-10";

/**
 * What this screen is. Under 1024 px, a sticky top bar with the agency's mark
 * (or a way back) and the other language. From 1024 px the sidebar holds the
 * mark, so this is the page's own heading, with the other language at its end.
 */
export function TopBar({ mark, back, title, language }: { mark?: React.ReactNode; back?: { href: string; label: string }; title: React.ReactNode; language?: React.ReactNode }) {
  return (
    <Navbar
      data-app-bar
      className="sticky top-0 z-20 min-h-15 gap-2.5 border-b border-base-300 bg-base-100 px-5 md:px-8 lg:static lg:min-h-0 lg:border-0 lg:bg-transparent lg:px-10 lg:pt-8 lg:pb-0"
    >
      {back ? <BackLink href={back.href} label={back.label} /> : mark && <span className="lg:hidden">{mark}</span>}
      <Heading level={1} size={5} className="min-w-0 flex-1 truncate lg:text-3xl lg:whitespace-normal">
        {title}
      </Heading>
      {language}
    </Navbar>
  );
}

/** The way back, a 44 px target. */
export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} aria-label={label} className="btn btn-ghost btn-square -ml-2.5 lg:-ml-3">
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
