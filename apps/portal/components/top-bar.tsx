import Link from "next/link";
import { Heading, Navbar } from "@wizeworks/silicaui-react";
import { ChevronLeft, Languages } from "@tendline/ui/icons";
import { PageCrumbs, type Crumb } from "./record-parts";

export { PAGE, READING } from "@/lib/page";

/**
 * What this screen is. Under 1024 px, a sticky top bar with the agency's mark
 * (or a way back) and the other language; a long title wraps to two lines and
 * the whole of it is in its tooltip. From 1024 px the sidebar holds the mark
 * and the crisis line, so this is the page's own heading: the way back as
 * words above the title ("‹ Back"), the title, and at its end the page's own
 * actions and the other language. A form page (D-131) passes `crumbs`: from
 * 1024 px they take the place of "‹ Back" (the place, the record, then the
 * task). A record page has no title here: it is `RecordPage` with its own
 * `RecordHeader` (components/record-parts.tsx), as in the consultant app.
 */
export function TopBar({
  mark,
  back,
  crumbs,
  title,
  language,
  actions,
  className = "",
}: {
  mark?: React.ReactNode;
  back?: { href: string; label: string };
  /** From 1024 px, the breadcrumb above the title in place of "‹ Back". */
  crumbs?: Crumb[];
  title: React.ReactNode;
  language?: React.ReactNode;
  /** Buttons for the whole page (Download PDF), next to the language from 1024 px. A phone has them in the page. */
  actions?: React.ReactNode;
  className?: string;
}) {
  // The page panel is a flex column from 1024 px: shrink-0 keeps a two-line heading from being squeezed under the page.
  return (
    <Navbar
      data-app-bar
      className={`sticky top-0 z-20 min-h-15 shrink-0 gap-2.5 border-b border-base-300 bg-base-100 px-4 md:px-8 lg:static lg:min-h-0 lg:flex-wrap lg:gap-x-6 lg:gap-y-1 lg:border-0 lg:bg-transparent lg:px-10 lg:pt-8 lg:pb-0 ${className}`}
    >
      {back ? (
        <>
          <span className="lg:hidden">
            <BackLink href={back.href} label={back.label} />
          </span>
          {crumbs ? (
            <span data-back className="hidden min-h-8 basis-full items-center lg:flex">
              <PageCrumbs items={crumbs} />
            </span>
          ) : (
            <Link href={back.href} data-back className="link link-hover hidden min-h-8 basis-full items-center gap-1 text-sm font-semibold text-secondary lg:inline-flex">
              <ChevronLeft aria-hidden className="size-4" />
              {back.label}
            </Link>
          )}
        </>
      ) : (
        mark && <span className="lg:hidden">{mark}</span>
      )}
      <Heading level={1} size={5} title={typeof title === "string" ? title : undefined} className="line-clamp-2 min-w-0 flex-1 break-words lg:line-clamp-none lg:text-3xl">
        {title}
      </Heading>
      {(actions || language) && (
        <span className="ms-auto flex shrink-0 items-center gap-x-3 lg:gap-x-4">
          {actions && <span className="hidden items-center gap-2 lg:flex">{actions}</span>}
          {language}
        </span>
      )}
    </Navbar>
  );
}

/** "Crisis line (559) 555-0100", the number kept on one line when the words wrap. */
export function CrisisLineText({ words, phone }: { words: (phone: string) => string; phone: string }) {
  const [before = "", after = ""] = words(phone).split(phone);
  return (
    <span>
      {before}
      <span className="whitespace-nowrap">{phone}</span>
      {after}
    </span>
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
    <a href={`/language?to=${to}&back=${encodeURIComponent(back)}`} lang={to} className="link link-hover inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary">
      <Languages aria-hidden className="hidden size-4 lg:block" />
      {label}
    </a>
  );
}
