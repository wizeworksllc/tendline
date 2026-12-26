"use client";

import { Pagination, Select } from "@wizeworks/silicaui-react";
import { LIST_SIZES, listSize, sortValue, type ListSort } from "@tendline/contracts";
import type { ListPageWords } from "@tendline/i18n";
import { ArrowDown, ArrowUp, ChevronsUpDown } from "../../icons";
import { barHref } from "../filter-bar/filter-bar";
import { nextSort, type SortColumn } from "./sort";

export { firstSort, nextSort, sortOptions, type SortColumn } from "./sort";

export interface ListPlace {
  path: string;
  params: URLSearchParams;
  /** A change of the same list: it takes the address's place. */
  navigate: (href: string) => void;
}

/**
 * D-155: a column's name that sorts the list. The one sorted by has its arrow and `aria-sort`; a click on it turns the
 * order around. A new order starts again at page 1. start: the sort the list has when the address names none.
 */
export function SortHead<K extends string>({ column, now, start, at, className }: { column: SortColumn<K>; now: ListSort<K>; start: string; at: ListPlace; className?: string }) {
  const on = now.key === column.key;
  const Arrow = !on ? ChevronsUpDown : now.down ? ArrowDown : ArrowUp;
  const next = sortValue(nextSort(column, now));
  return (
    <th scope="col" aria-sort={on ? (now.down ? "descending" : "ascending") : undefined} className={className}>
      <button
        type="button"
        onClick={() => at.navigate(barHref(at.path, at.params, { sort: next === start ? "" : next }))}
        className={`-mx-1 -my-2 inline-flex min-h-10 cursor-pointer items-center gap-1 rounded-field px-1 whitespace-nowrap hover:text-primary ${on ? "text-primary" : ""}`}
      >
        {column.label}
        <Arrow aria-hidden className="size-3.5 flex-none" />
      </button>
    </th>
  );
}

/**
 * D-155: the foot of a list: "Showing 1–10 of 38", how many rows a page has, and the pages. Both live in the address.
 * A new size starts again at page 1. turn: goes to another page, so Back returns to this one.
 */
export function ListFoot({ page, total, at, turn, words: w }: { page: number; total: number; at: ListPlace; turn: (href: string) => void; words: ListPageWords["list"] }) {
  if (!total) return null;
  const size = listSize(at.params.get("size"));
  const pages = Math.ceil(total / size);
  return (
    <div data-pager className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 max-sm:w-full max-sm:justify-between">
        <p className="text-sm text-secondary tabular-nums" aria-live="polite">
          {w.showing(String((page - 1) * size + 1), String(Math.min(total, page * size)), String(total))}
        </p>
        {total > LIST_SIZES[0] && (
          <span className="flex items-center gap-2 text-sm text-secondary">
            <span aria-hidden>{w.rows}</span>
            <Select
              aria-label={w.rowsFor}
              size="sm"
              className="w-20 text-base-content"
              value={String(size)}
              items={LIST_SIZES.map((n) => ({ value: String(n), label: String(n) }))}
              onValueChange={(n) => at.navigate(barHref(at.path, at.params, { size: n === String(LIST_SIZES[0]) ? "" : String(n) }))}
            />
          </span>
        )}
      </div>
      {pages > 1 && (
        <Pagination
          page={page}
          count={pages}
          onValueChange={(next: number) => turn(barHref(at.path, at.params, next > 1 ? { page: String(next) } : {}))}
          color="primary"
          aria-label={w.pages}
          className="max-sm:mx-auto"
        />
      )}
    </div>
  );
}
