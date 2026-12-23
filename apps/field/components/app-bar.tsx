import { Heading, Navbar } from "@wizeworks/silicaui-react";
import { SyncState } from "./outbox-sync";
import { SearchButton } from "./search";

/** A screen's padding: wider on a tablet or laptop. The bottom room for the dock or footer is set per screen. */
export const PAGE = "px-4 pt-4 md:px-8 md:pt-6 lg:px-10";

/**
 * What this screen is. Under 1024 px, a sticky top bar with the agency's
 * mark or a way back. A main screen (no way back) ends with search and the
 * sync icon (D-66, D-91), after the page's own badge if it has one, with what
 * the page adds between them (`tools`: Today's bell, D-92); any
 * other screen shows the sync icon when it asks for it (`sync`). From
 * 1024 px the sidebar holds all of that, so this is the page's own heading,
 * with `crumb` (a Breadcrumb) on its own line above the title.
 */
export function AppBar({
  mark,
  start,
  crumb,
  title,
  end,
  tools,
  sync,
}: {
  mark?: React.ReactNode;
  start?: React.ReactNode;
  crumb?: React.ReactNode;
  title: React.ReactNode;
  end?: React.ReactNode;
  tools?: React.ReactNode;
  sync?: boolean;
}) {
  return (
    <Navbar data-app-bar className={`sticky top-0 z-20 shrink-0 gap-2 lg:static lg:min-h-0 lg:border-0 lg:bg-transparent lg:px-10 lg:pt-8 lg:pb-0 lg:shadow-none ${crumb ? "lg:flex-wrap lg:gap-y-1" : ""}`}>
      {crumb && <div className="hidden basis-full lg:block">{crumb}</div>}
      {start ?? (mark && <span className="lg:hidden">{mark}</span>)}
      <Heading level={1} size={5} className="min-w-0 flex-1 truncate lg:text-3xl lg:whitespace-normal">
        {title}
      </Heading>
      {end}
      {!start && <SearchButton />}
      {tools}
      {(sync ?? (!start && !end)) && <SyncState />}
    </Navbar>
  );
}
