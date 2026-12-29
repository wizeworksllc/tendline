import { Heading, Navbar } from "@wizeworks/silicaui-react";
import { CrisisCallButton } from "@tendline/ui/crisis-call";
import { BarTenant } from "./bar-tenant";
import { SyncState } from "./outbox-sync";
import { SearchButton } from "./search";
import { PAGE_TITLE } from "@/lib/title";

/** A screen's padding: wider on a tablet or laptop. The bottom room for the dock or footer is set per screen. */
export const PAGE = "px-4 pt-4 md:px-8 md:pt-6 lg:px-10";

/**
 * What this screen is. Under 1024 px, a sticky top bar with the agency's tile
 * or a way back, then the red Crisis call button (CRISIS-07), search on a main
 * screen (D-91), what the page adds (`tools`: Today's bell, D-92) and the
 * sync icon (D-66). The title is the page's own heading under the bar, as in
 * the office app, so the button never cuts it short. From 1024 px the sidebar
 * holds what the bar does, and only the heading is left, with `crumb` (a
 * Breadcrumb) on its own line above it and the page's buttons (`end`) beside it.
 */
export function AppBar({
  start,
  crumb,
  title,
  end,
  tools,
  sync,
}: {
  start?: React.ReactNode;
  crumb?: React.ReactNode;
  title: React.ReactNode;
  end?: React.ReactNode;
  tools?: React.ReactNode;
  sync?: boolean;
}) {
  return (
    <>
      <Navbar data-app-bar className="sticky top-0 z-20 shrink-0 gap-1 min-[360px]:gap-2 lg:hidden">
        {start ?? <BarTenant />}
        <span className="flex-1" />
        <CrisisCallButton place="bar" />
        {!start && <SearchButton />}
        {tools}
        {(sync ?? (!start && !end)) && <SyncState />}
      </Navbar>
      <div data-page-title="" className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 px-4 pt-4 md:px-8 md:pt-6 lg:gap-x-2 lg:px-10 lg:pt-8">
        {crumb && <div className="hidden basis-full lg:block">{crumb}</div>}
        <Heading level={1} size={4} className={`min-w-0 flex-1 ${PAGE_TITLE}`}>
          {title}
        </Heading>
        {end}
      </div>
    </>
  );
}

/**
 * The line under the title and the page's main buttons, first in `main`. It
 * closes the page gap under the title, so title, line and buttons sit
 * as in the office's PageHeader (D-150): 4 px under the title, the buttons at
 * the right, level with the foot of the line.
 */
export function PageLede({ name, children, actions, className = "" }: { /** Who or what the page is about, above the line. */ name?: React.ReactNode; children: React.ReactNode; actions?: React.ReactNode; className?: string }) {
  return (
    <div data-page-lede="" className={`-mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4 md:-mt-5 lg:items-end ${className}`}>
      <div className="flex min-w-0 flex-col gap-0.5">
        {name && <span className="text-xl font-semibold">{name}</span>}
        <p className="max-w-prose text-sm text-secondary md:text-base">{children}</p>
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2 empty:hidden max-sm:*:min-h-11 max-sm:*:flex-1 sm:ms-auto lg:-mt-4">{actions}</div>}
    </div>
  );
}
