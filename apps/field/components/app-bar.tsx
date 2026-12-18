import { Heading, Navbar } from "@wizeworks/silicaui-react";
import { SyncState } from "./outbox-sync";

/** A screen's padding: wider on a tablet or laptop. The bottom room for the dock or footer is set per screen. */
export const PAGE = "px-4 pt-4 md:px-8 md:pt-6 lg:px-10";

/**
 * What this screen is. Under 1024 px, a sticky top bar with the agency's
 * mark or a way back, and room for one thing at the end: by default the
 * sync icon on a main screen (`sync`, D-66), which opens the outbox. From
 * 1024 px the sidebar holds the mark and the sync card, so this is the
 * page's own heading.
 */
export function AppBar({ mark, start, title, end, sync }: { mark?: React.ReactNode; start?: React.ReactNode; title: React.ReactNode; end?: React.ReactNode; sync?: boolean }) {
  return (
    <Navbar data-app-bar className="sticky top-0 z-20 shrink-0 gap-2 lg:static lg:min-h-0 lg:border-0 lg:bg-transparent lg:px-10 lg:pt-8 lg:pb-0 lg:shadow-none">
      {start ?? (mark && <span className="lg:hidden">{mark}</span>)}
      <Heading level={1} size={5} className="min-w-0 flex-1 truncate lg:text-3xl lg:whitespace-normal">
        {title}
      </Heading>
      {end ?? ((sync ?? Boolean(mark)) && <SyncState />)}
    </Navbar>
  );
}
