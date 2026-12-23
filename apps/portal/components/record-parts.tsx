// D-131: the shared record and form page parts (`@tendline/ui/record-parts`) with the portal's link.
// A record or form page uses these and writes none of its own. A record page is `RecordPage` with its
// `RecordHeader` inside; a form page keeps the task as the top bar's title (`TopBar` with `crumbs`).
import type { ComponentProps, ReactNode } from "react";
import Link from "next/link";
import { Navbar } from "@wizeworks/silicaui-react";
import * as Parts from "@tendline/ui/record-parts";
import type { Crumb } from "@tendline/ui/record-parts";
import { ChevronLeft } from "@tendline/ui/icons";
import { PAGE, READING } from "@/lib/page";

export { FieldPair, FormActions, FormColumn, FormSection, RecordColumns, RecordHeader, type Crumb } from "@tendline/ui/record-parts";

type NoLink<T> = Omit<T, "link">;

export function PageCrumbs(props: NoLink<ComponentProps<typeof Parts.PageCrumbs>>) {
  return <Parts.PageCrumbs {...props} link={Link} />;
}

export function RecordSection(props: NoLink<ComponentProps<typeof Parts.RecordSection>>) {
  return <Parts.RecordSection {...props} link={Link} />;
}

/**
 * D-131 (record pages), the same frame as the consultant app's: under 1024 px a sticky bar with the way back,
 * named for the place it goes ("‹ Documents"), or the agency's mark when there is nowhere to go back to, and the
 * other language. It holds no heading: the record's `RecordHeader` under it is the page's one `h1`.
 */
export function RecordBar({ back, mark, language }: { back?: Crumb & { href: string }; mark?: ReactNode; language?: ReactNode }) {
  return (
    <Navbar data-app-bar className="sticky top-0 z-20 min-h-15 shrink-0 gap-2.5 border-b border-base-300 bg-base-100 px-4 md:px-8 lg:hidden">
      {back ? (
        <Link href={back.href} className="btn btn-ghost -ml-2 min-h-11 min-w-0 gap-1 px-2 font-semibold">
          <ChevronLeft aria-hidden className="shrink-0" />
          <span className="truncate">{back.label}</span>
        </Link>
      ) : (
        mark
      )}
      <span className="flex-1" />
      {language}
    </Navbar>
  );
}

/**
 * D-131 (record pages): one record. Under 1024 px the bar above; from 1024 px the breadcrumb (`crumbs`: the
 * place, then the record) with the other language at its end. The page puts its `RecordHeader` and its columns
 * inside, `gap-page` apart. `back` is where the phone's way back goes; `room` is the bottom room a fixed footer needs.
 */
export function RecordPage({
  titleId,
  crumbs,
  back,
  mark,
  language,
  room = "",
  children,
}: {
  titleId: string;
  crumbs: Crumb[];
  back?: Crumb & { href: string };
  mark?: ReactNode;
  language?: ReactNode;
  room?: string;
  children: ReactNode;
}) {
  return (
    <>
      <RecordBar back={back} mark={mark} language={language} />
      <main className={`${PAGE} ${READING} ${room}`}>
        <article aria-labelledby={titleId} className="flex flex-col gap-page">
          <div className="flex min-h-8 flex-wrap items-center justify-between gap-x-6 gap-y-1 max-lg:hidden">
            <PageCrumbs items={crumbs} />
            {language}
          </div>
          {children}
        </article>
      </main>
    </>
  );
}
