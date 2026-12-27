// PLAT-08 (D-155): how a list is paged and sorted, the same in every app: ?size=, ?page= and ?sort=.

/** How many rows a page can have. The first is what a list starts with. */
export const LIST_SIZES = [10, 25, 50, 100] as const;
export type ListSize = (typeof LIST_SIZES)[number];

/** ?size=; a value that is not a choice gives the first one. */
export const listSize = (asked: string | null | undefined): ListSize => LIST_SIZES.find((n) => String(n) === asked) ?? LIST_SIZES[0];

/** What a list is sorted by. In an address it is the key, with a minus in front when it runs from last to first: `-visit`. */
export interface ListSort<K extends string = string> {
  key: K;
  down: boolean;
}

/** ?sort=, when it names one of `keys`; if not, `start`. */
export function listSort<K extends string>(asked: string | null | undefined, keys: readonly K[], start: string): ListSort<K> {
  const read = (v: string): ListSort<K> | null => {
    const down = v.startsWith("-");
    const key = keys.find((k) => k === (down ? v.slice(1) : v));
    return key ? { key, down } : null;
  };
  return read(asked ?? "") ?? read(start) ?? { key: keys[0]!, down: false };
}
export const sortValue = (s: ListSort): string => `${s.down ? "-" : ""}${s.key}`;

/** ?page=; anything else is the first page. */
export const listPage = (asked: string | null | undefined): number => Math.max(1, Math.min(10_000, Number.parseInt(asked ?? "1", 10) || 1));

type SortBy = string | number | null | undefined;
/**
 * The rows in the order asked, for a list held whole. by: what a row sorts by, for each column. A row with nothing there
 * is last both ways, and equal ones keep the order they came in.
 */
export function sortRows<T, K extends string>(rows: readonly T[], sort: ListSort<K>, by: Record<K, (row: T) => SortBy>): T[] {
  const of = by[sort.key];
  const none = (v: SortBy) => v === null || v === undefined || v === "";
  return rows
    .map((row) => ({ row, v: of(row) }))
    .sort((a, b) => {
      if (none(a.v) || none(b.v)) return Number(none(a.v)) - Number(none(b.v));
      const d = typeof a.v === "number" && typeof b.v === "number" ? a.v - b.v : String(a.v).localeCompare(String(b.v), undefined, { sensitivity: "base", numeric: true });
      return sort.down ? -d : d;
    })
    .map((x) => x.row);
}

/** One page of rows held whole. A page past the end is the last one. */
export function pageRows<T>(rows: readonly T[], asked: string | null | undefined, size: number): { items: T[]; page: number; total: number } {
  const page = Math.min(listPage(asked), Math.max(1, Math.ceil(rows.length / size)));
  return { items: rows.slice((page - 1) * size, page * size), page, total: rows.length };
}
