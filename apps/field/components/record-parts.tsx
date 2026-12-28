// D-131: the shared record and form page parts (`@tendline/ui/record-parts`)
// with the consultant app's link, and the frame a record or a form page has in
// this app: under 1024 px a sticky bar with the way back, from 1024 px the
// breadcrumb. A record writes its own header (`RecordHeader`) under it.
import type { ComponentProps, ReactNode } from "react";
import Link from "next/link";
import { Navbar } from "@wizeworks/silicaui-react";
import * as Parts from "@tendline/ui/record-parts";
import type { Crumb } from "@tendline/ui/record-parts";
import { ChevronLeft } from "@tendline/ui/icons";
import { AppBar, PAGE, PageLede } from "./app-bar";
import { BackLink } from "./back-link";
import { CrisisCallButton } from "@tendline/ui/crisis-call";
import { SyncState } from "./outbox-sync";
import { SearchButton } from "./search";

export { FieldPair, FormActions, FormColumn, FormSection, RecordColumns, RecordHeader, type Crumb } from "@tendline/ui/record-parts";

type NoLink<T> = Omit<T, "link">;

export function PageCrumbs(props: NoLink<ComponentProps<typeof Parts.PageCrumbs>>) {
  return <Parts.PageCrumbs {...props} link={Link} />;
}

export function RecordSection(props: NoLink<ComponentProps<typeof Parts.RecordSection>>) {
  return <Parts.RecordSection {...props} link={Link} />;
}

/** The step before the page: where the way back goes on a phone. */
function backOf(crumbs: Crumb[]): { href: string; label: string } {
  const step = crumbs.slice(0, -1).findLast((c) => c.href);
  return { href: step?.href ?? "/", label: step?.label ?? "" };
}

/**
 * Under 1024 px: the way back to the list, named, a 44 px target, then what
 * the Crisis call button (CRISIS-07), search and the sync icon. The record's
 * name is its header's heading just under it, so the bar holds no heading.
 * From 1024 px the breadcrumb takes its place.
 */
export function RecordBar({ back }: { back: { href: string; label: string } }) {
  return (
    <Navbar data-app-bar className="sticky top-0 z-20 shrink-0 gap-2 lg:hidden">
      <Link href={back.href} className="btn btn-ghost -ml-2 min-h-11 min-w-0 gap-1 px-2 font-semibold">
        <ChevronLeft aria-hidden className="shrink-0" />
        <span className="truncate">{back.label}</span>
      </Link>
      <span className="flex-1" />
      <CrisisCallButton place="bar" />
      <SearchButton />
      <SyncState />
    </Navbar>
  );
}

/**
 * D-131 (record pages): one record. `crumbs` is the list, then the record;
 * `back` changes where the phone's way back goes (the page the person came
 * from). `room` is the bottom room the page's dock or footer needs. The page
 * puts its `RecordHeader`, tabs and columns inside, `gap-page` apart.
 */
export function RecordPage({
  titleId,
  crumbs,
  back,
  room = "pb-28 lg:pb-12",
  children,
}: {
  titleId: string;
  crumbs: Crumb[];
  back?: { href: string; label: string };
  room?: string;
  children: ReactNode;
}) {
  return (
    <>
      <RecordBar back={back ?? backOf(crumbs)} />
      <main className={`${PAGE} ${room}`}>
        <article aria-labelledby={titleId} className="flex flex-col gap-page">
          <div className="max-lg:hidden">
            <PageCrumbs items={crumbs} />
          </div>
          {children}
        </article>
      </main>
    </>
  );
}

/**
 * D-131 (form pages): a form of five fields or more. Under 1024 px the bar's
 * way back and the task as the title; from 1024 px the breadcrumb over the
 * title. Then one line that says what is needed now, and the page's one
 * column (`FormColumn`) with Cancel and the main job at its foot.
 */
export function FormPage({
  crumbs,
  back,
  title,
  lede,
  room = "pb-28 lg:pb-12",
  children,
}: {
  crumbs: Crumb[];
  back?: { href: string; label: string };
  title: string;
  lede?: ReactNode;
  room?: string;
  children: ReactNode;
}) {
  const way = back ?? backOf(crumbs);
  return (
    <>
      <AppBar start={<BackLink href={way.href} label={way.label} className="lg:hidden" />} crumb={<PageCrumbs items={crumbs} />} title={title} sync />
      <main className={`${PAGE} flex flex-col gap-page ${room}`}>
        {lede && <PageLede>{lede}</PageLede>}
        {children}
      </main>
    </>
  );
}
