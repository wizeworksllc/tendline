"use client";

import { useEffect, useId, useState } from "react";
import {
  Badge,
  Button,
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
  Label,
  NativeSelect,
} from "@wizeworks/silicaui-react";
import { ListToolbar } from "../list-toolbar/list-toolbar";
import type { IndexToolbarWords } from "@tendline/i18n";
import { Download, SlidersHorizontal, X } from "../../icons";

/** The toolbar's words: `indexToolbar[lang]` from `@tendline/i18n` (staff `shared.index`). */
export type IndexWords = Pick<IndexToolbarWords, "filters" | "filtersOn" | "clear" | "done" | "exportList" | "withCount">;

/**
 * One filter of a list, kept in the address under `key`.
 *
 * place: "row" sits in the toolbar at every width (Status); "wide" sits in the row from 80rem and in the
 * Filters panel below it; "panel" sits only in the Filters panel.
 * start: the choice that means "not filtered" (Status starts on "active"); it is left out of the address.
 * resets: the keys a change here takes off, when their choices depend on this one.
 * counts: false for a choice that is not a filter (sort): Clear filters leaves it, the button does not count it.
 */
export interface IndexFilter {
  key: string;
  label: string;
  options: { value: string; label: string; count?: number }[];
  place: "row" | "wide" | "panel";
  start?: string;
  resets?: string[];
  counts?: boolean;
}

/**
 * D-131, the index page standard: the row above a list. The filters sit at the start, then one Filters button
 * for the rest (with the count of its filters that are on), then "Clear filters" once any filter is off its
 * start. The search box and the Table/Cards switch go in `children`, at the end. Every filter lives in the
 * address, so a filtered list can be shared; never put search words there (a name in a URL is PHI).
 *
 * The Filters panel comes in from the right; on a phone it is a sheet from the bottom that also holds Clear
 * filters and Export (`exportHref`), and the search goes under the row.
 *
 * path: the list's own address (`/individuals`). title: the panel's title ("Filter individuals").
 * params and navigate: the address's query now and how to move to a new one; each app passes its router's
 * (Next's `useSearchParams` and `router.replace` with `scroll: false`), so this part knows no framework.
 */
export function IndexFilters({
  path,
  title,
  filters,
  exportHref,
  children,
  fill,
  params,
  navigate,
  words: w,
}: {
  path: string;
  title: string;
  filters: IndexFilter[];
  exportHref?: string | null;
  children?: React.ReactNode;
  /**
   * For a narrow list card beside an open item (Approvals): at every width, as on a phone, the first filter and
   * Filters share line one (the filter takes the room left), and the search fills line two. Clear is in the panel.
   */
  fill?: boolean;
  params: URLSearchParams;
  navigate: (href: string) => void;
  words: IndexWords;
}) {
  const side = useSide();
  const counted = filters.filter((f) => f.counts !== false);
  const on = counted.filter((f) => params.get(f.key)).length;
  const inPanel = counted.filter((f) => f.place === "panel" && params.get(f.key)).length;
  // A second row filter is in the panel on a phone, so it needs the button too.
  const rows = filters.filter((f) => f.place === "row").length;
  const hasPanel = filters.some((f) => f.place !== "row") || rows > 1 || Boolean(exportHref);

  const go = (changes: Record<string, string>) => {
    const next = new URLSearchParams(params);
    next.delete("page");
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    navigate(next.size ? `${path}?${next}` : path);
  };
  const pick = (f: IndexFilter, value: string) =>
    go({ [f.key]: value === (f.start ?? "") ? "" : value, ...Object.fromEntries((f.resets ?? []).map((k) => [k, ""])) });
  const clear = () => go(Object.fromEntries(counted.map((f) => [f.key, ""])));
  const value = (f: IndexFilter) => params.get(f.key) ?? f.start ?? "";

  return (
    <ListToolbar
      fill={fill}
      start={
        <div role="group" aria-label={w.filters} className={`flex w-full items-center gap-2 ${fill ? "" : "flex-wrap sm:w-auto"}`}>
          {filters
            .filter((f) => f.place === "row")
            .map((f, i) => (
              // The first row filter takes the phone's row beside the Filters button.
              <FilterSelect key={f.key} words={w} filter={f} value={value(f)} onPick={pick} className={i === 0 ? (fill ? "w-auto min-w-0 flex-1" : "w-auto max-sm:min-w-0 max-sm:flex-1") : "w-auto max-sm:hidden"} />
            ))}
          {filters
            .filter((f) => f.place === "wide")
            .map((f) => (
              <FilterSelect key={f.key} words={w} filter={f} value={value(f)} onPick={pick} className="w-auto max-xl:hidden" />
            ))}
          {hasPanel && (
            <Drawer>
              <DrawerTrigger>
                <Button className={`flex-none ${filters.some((f) => f.place === "panel") ? "" : filters.some((f) => f.place === "wide") ? "xl:hidden" : "sm:hidden"}`} aria-label={inPanel ? `${w.filters}, ${w.filtersOn(inPanel)}` : undefined}>
                  <SlidersHorizontal aria-hidden />
                  {w.filters}
                  {inPanel > 0 && (
                    <Badge size="sm" color="primary" aria-hidden>
                      {inPanel}
                    </Badge>
                  )}
                </Button>
              </DrawerTrigger>
              <DrawerContent side={side}>
                <DrawerHeader sticky>
                  <DrawerTitle>{title}</DrawerTitle>
                  <DrawerClose>
                    <Button variant="ghost" shape="square" size="sm" aria-label={w.done}>
                      <X aria-hidden />
                    </Button>
                  </DrawerClose>
                </DrawerHeader>
                <div className="flex flex-col gap-3 py-2">
                  {filters.map((f, i) => {
                    // The first row filter stays in the row; a later one sits here on a phone, a wide one below 80rem.
                    if (f.place === "row" && i === filters.findIndex((x) => x.place === "row")) return null;
                    const hide = f.place === "row" ? "sm:hidden" : f.place === "wide" ? "xl:hidden" : "";
                    return <FilterSelect key={f.key} words={w} filter={f} value={value(f)} onPick={pick} stacked className={hide} />;
                  })}
                </div>
                <DrawerFooter sticky>
                  {on > 0 && (
                    <Button variant="link" onClick={clear}>
                      {w.clear}
                    </Button>
                  )}
                  {exportHref && (
                    // Beside the page title on a laptop; here on a phone.
                    <a href={exportHref} className="btn sm:hidden" download>
                      <Download aria-hidden />
                      {w.exportList}
                    </a>
                  )}
                  <DrawerClose>
                    <Button color="primary">{w.done}</Button>
                  </DrawerClose>
                </DrawerFooter>
              </DrawerContent>
            </Drawer>
          )}
          {/* In a narrow card (fill) Clear waits in the Filters panel, as on a phone, so the row keeps its room. */}
          {on > 0 && !fill && (
            <Button variant="link" onClick={clear} className="max-sm:hidden">
              {w.clear}
            </Button>
          )}
        </div>
      }
    >
      {children}
    </ListToolbar>
  );
}

/**
 * One filter as a select. In the row its label is for screen readers and its first option names it ("All
 * centers"); in the panel the label is on show, as in a form. A choice with a count reads "Active (132)".
 */
function FilterSelect({
  words,
  filter: f,
  value,
  onPick,
  stacked,
  className = "",
}: {
  words: IndexWords;
  filter: IndexFilter;
  value: string;
  onPick: (f: IndexFilter, value: string) => void;
  stacked?: boolean;
  className?: string;
}) {
  const id = useId();
  const select = (
    <NativeSelect id={id} value={value} onChange={(e) => onPick(f, e.target.value)} className={stacked ? "w-full" : className}>
      {f.options.map((o) => (
        <option key={o.value} value={o.value}>{o.count === undefined ? o.label : words.withCount(o.label, o.count)}</option>
      ))}
    </NativeSelect>
  );
  return stacked ? (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <Label htmlFor={id}>{f.label}</Label>
      {select}
    </div>
  ) : (
    <>
      <label htmlFor={id} className="sr-only">{f.label}</label>
      {select}
    </>
  );
}

/** The Drawer's side: from the right on a laptop, a sheet from the bottom on a phone (under 640 px). */
function useSide(): "right" | "bottom" {
  const [side, setSide] = useState<"right" | "bottom">("bottom");
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 40rem)");
    const pick = () => setSide(wide.matches ? "right" : "bottom");
    pick();
    wide.addEventListener("change", pick);
    return () => wide.removeEventListener("change", pick);
  }, []);
  return side;
}
