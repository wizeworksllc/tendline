"use client";

import { Input } from "@wizeworks/silicaui-react";
import { Search } from "@tendline/ui/icons";
import { IndexFilters } from "@/components/index-filters";
import { useWords } from "@/components/lang";

type Choice = { value: string; label: string; count: number };

/**
 * CONTENT-01, CONTENT-02, D-131: the row above the News and library list. Kind of item first (it starts on
 * Everything), then, for the office, Who sees it beside it from 80rem and in the Filters panel below that.
 * The search box sits at the end. Titles are never about a client, so its words may live in the address.
 *
 * audiences: the Who sees it choices with their counts, empty for a reader who does not publish.
 */
export function LibraryToolbar({ kinds, audiences, view, audience, q }: { kinds: Choice[]; audiences: Choice[]; view: string; audience: string; q: string }) {
  const w = useWords().t.office.library;
  return (
    <IndexFilters
      path="/library"
      title={w.filtersTitle}
      filters={[
        { key: "view", label: w.kindOfItem, place: "row", start: "all", options: kinds },
        ...(audiences.length ? [{ key: "audience", label: w.whoSees, place: "wide" as const, options: audiences }] : []),
      ]}
    >
      <form role="search" action="/library" className="relative w-full sm:w-72">
        {view !== "all" && <input type="hidden" name="view" value={view} />}
        {audience && <input type="hidden" name="audience" value={audience} />}
        <label htmlFor="library-q" className="sr-only">{w.search}</label>
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-secondary" />
        <Input id="library-q" name="q" type="search" defaultValue={q} placeholder={w.search} className="w-full pl-9" enterKeyHint="search" />
      </form>
    </IndexFilters>
  );
}
