import { Heading, Navbar } from "@wizeworks/silicaui-react";

/** A screen's padding: wider on a tablet or laptop. The bottom room for the dock or footer is set per screen. */
export const PAGE = "px-4 pt-4 md:px-8 md:pt-6 lg:px-10";

/**
 * What this screen is. On a phone, a sticky top bar with the agency's mark
 * or a way back, and room for one thing at the end. From 768 px the header
 * holds the mark, so this is the page's own heading.
 */
export function AppBar({ mark, start, title, end }: { mark?: React.ReactNode; start?: React.ReactNode; title: React.ReactNode; end?: React.ReactNode }) {
  return (
    <Navbar data-app-bar className="sticky top-0 z-20 gap-2 md:static md:min-h-0 md:bg-transparent md:px-8 md:pt-8 md:pb-0 md:border-0 md:shadow-none lg:px-10">
      {start ?? (mark && <span className="md:hidden">{mark}</span>)}
      <Heading level={1} size={5} className="min-w-0 flex-1 truncate md:text-3xl md:whitespace-normal">
        {title}
      </Heading>
      {end}
    </Navbar>
  );
}
