"use client";

import type { ElementType, ReactNode } from "react";
import type { ListSort } from "@tendline/contracts";
import { indexToolbar, listPageWords, type Lang } from "@tendline/i18n";
import { ListFoot as Foot, SortHead as Head, type SortColumn } from "../list-page/list-page";
import { ListRows as Rows, pageIn, useListSearch } from "../list-page/list-rows";
import { ListTiles as Tiles, type ListTile } from "../list-tiles/list-tiles";
import { IndexFilters as Filters, type IndexFiltersProps } from "./index-filters";
import { IndexViews as Views } from "./index-parts";
import { ViewButtons as Buttons, ViewMenu as Menu, type ViewButton, type ViewOption } from "./view-menu";

/** What an app gives its list pages: the page's own address, its router, its link and the reader's language. */
export interface ListApp {
  path: string;
  params: URLSearchParams;
  /** A change of the same list: it takes the address's place. */
  navigate: (href: string) => void;
  /** Another page of the list: Back returns to this one. */
  turn: (href: string) => void;
  link: ElementType;
  lang: Lang;
}

/**
 * D-159: the parts of an index page, bound to one app's router, link and language, so every list in every app is
 * the same and a server page passes plain data only. Each app makes them once, in `components/list-parts.tsx`.
 */
export function makeListParts(useListApp: () => ListApp) {
  /** The search bar over the list. path: the list's own address, on a page that has another one (a task open beside its list). */
  function IndexFilters({ path, ...props }: IndexFiltersProps & { path?: string }) {
    const app = useListApp();
    return <Filters {...props} path={path ?? app.path} params={app.params} navigate={app.navigate} words={listPageWords(app.lang)} exportWord={indexToolbar[app.lang].exportList} />;
  }
  /** The Table and Cards segments, in `IndexFilters`. */
  function IndexViews(props: { cards: boolean; tableHref: string; cardsHref: string }) {
    const app = useListApp();
    return <Views {...props} words={indexToolbar[app.lang]} link={app.link} />;
  }
  /** The page's own views (List, Week, Month) as one menu, in `IndexFilters`. */
  function ViewMenu(props: { label: string; value: string; options: ViewOption[] }) {
    return <Menu {...props} link={useListApp().link} />;
  }
  /** The looks of one page (List, Week, Day, Map), joined onto `IndexFilters`. */
  function ViewButtons(props: { label: string; current: string; views: ViewButton[] }) {
    return <Buttons {...props} link={useListApp().link} />;
  }
  /** A column's name that sorts the list. start: the sort the list has when the address names none. */
  function SortHead({ column, start, className }: { column: SortColumn; start: string; className?: string }) {
    const app = useListApp();
    const asked = app.params.get("sort") || start;
    const now: ListSort = asked.startsWith("-") ? { key: asked.slice(1), down: true } : { key: asked, down: false };
    return <Head column={column} now={now} start={start} at={app} {...(className ? { className } : {})} />;
  }
  /** The foot of a list the API pages. */
  function ListFoot({ page, total }: { page: number; total: number }) {
    const app = useListApp();
    const search = useListSearch();
    // What the words found has its own pages, outside the address.
    const turn = search?.words.trim() ? (href: string) => search.turn(pageIn(href)) : app.turn;
    return <Foot page={page} total={total} at={app} turn={turn} words={listPageWords(app.lang).list} />;
  }
  /** A list the page loads whole: a page at a time, and the words typed in the bar find rows. Each row is in a `RowShown`. */
  function ListRows(props: { rows: { id: string; text: string }[]; empty: ReactNode; children: ReactNode }) {
    const app = useListApp();
    return <Rows {...props} at={app} turn={app.turn} words={listPageWords(app.lang).list} />;
  }
  /** The list's numbers, each opening its rows. */
  function ListTiles(props: { label: string; tiles: ListTile[]; record?: boolean }) {
    return <Tiles {...props} link={useListApp().link} />;
  }
  return { IndexFilters, IndexViews, ViewMenu, ViewButtons, SortHead, ListFoot, ListRows, ListTiles };
}
export { useListSearch };
