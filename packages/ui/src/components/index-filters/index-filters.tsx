"use client";

import type { ElementType, ReactNode } from "react";
import type { ListPageWords } from "@tendline/i18n";
import { Building2, Check, ChevronsUpDown, Download, Eye, Landmark, MapPin, Tag, Target, UserRound, Users } from "../../icons";
import { FilterBar, type BarFilter, type BarPeriod, type BarPerson } from "../filter-bar/filter-bar";
import { useListSearch } from "../list-page/list-rows";
import { sortOptions, type SortColumn } from "../list-page/sort";

const ICONS = { status: Check, show: Eye, staff: UserRound, people: Users, center: Landmark, partner: Building2, kind: Tag, target: Target, place: MapPin } satisfies Record<string, ElementType>;

/** One filter of a list (`BarFilter`), as plain data: a page can make it on the server. icon: what kind of thing it holds. */
export type IndexFilter = Omit<BarFilter, "icon" | "sort"> & { icon: keyof typeof ICONS };

export interface IndexFiltersProps {
  filters: IndexFilter[];
  /** The dates the list shows, when it has any. */
  period?: BarPeriod;
  /** What a phone's Filters can sort by: the table's own columns, and the sort the list starts with. */
  sorts?: { columns: SortColumn[]; start: string };
  /** What the empty box says ("Find a center or add a filter"). */
  find?: keyof ListPageWords["bar"] & `find${string}`;
  quick?: { label: string; changes: Record<string, string> }[];
  /** The person the page is narrowed to, under `client`, and how words find one (D-169). */
  person?: { chosen: string | null; find: (words: string) => Promise<BarPerson[]> };
  /** The list as a file: beside the page's title on a laptop, in the menu on a phone. */
  exportHref?: string | null;
  /** The Table and Cards segments (`IndexViews`), or another one joined onto the bar. */
  children?: ReactNode;
}

/**
 * D-131, D-159: the one place to filter a list, on every index page: the search bar of `FilterBar`, over the numbers
 * and the list. Inside a `ListSearch`, words typed in it narrow the list as well; they stay out of the address.
 * params and navigate: the address's query now and how to move to a new one; each app passes its router's.
 */
export function IndexFilters({ path, filters, period, sorts, find, quick, person, exportHref, children, params, navigate, words: w, exportWord }: IndexFiltersProps & { path: string; params: URLSearchParams; navigate: (href: string) => void; words: ListPageWords; exportWord: string }) {
  const search = useListSearch();
  const all: BarFilter[] = filters.map((f) => ({ ...f, icon: ICONS[f.icon] }));
  if (sorts) all.push({ key: "sort", label: w.list.sort, icon: ChevronsUpDown, sort: true, start: sorts.start, options: sortOptions(sorts.columns, w.list) });
  return (
    <FilterBar
      path={path}
      params={params}
      navigate={navigate}
      words={w.bar}
      filters={all}
      {...(period ? { period } : {})}
      {...(quick ? { quick } : {})}
      {...(person ? { person } : {})}
      {...(search ? { search } : {})}
      {...(find ? { find: w.bar[find] as string } : {})}
      show={w.bar.showList}
      foot={
        exportHref ? (
          <a href={exportHref} className="btn w-full" download>
            <Download aria-hidden />
            {exportWord}
          </a>
        ) : undefined
      }
    >
      {children}
    </FilterBar>
  );
}
