// PLAT-08 (D-155): the columns a list can be sorted by, and their words.
import { sortValue, type ListSort } from "@tendline/contracts";
import type { ListPageWords } from "@tendline/i18n";
import type { BarOption } from "../filter-bar/filter-bar";

export interface SortColumn<K extends string = string> {
  key: K;
  label: string;
  /** A shorter name for the Sort menu, when the column's is long. */
  short?: string;
  /** What it holds: it says which end the first click puts on top, and the words of the Sort menu. */
  holds: "text" | "date" | "number" | "status" | "wait" | "result";
}

/** The first click on a date, a number or a wait shows the newest, the most or the longest; on the others, the first one. */
const DOWN_FIRST: SortColumn["holds"][] = ["date", "number", "wait"];
export const firstSort = <K extends string>(c: SortColumn<K>): ListSort<K> => ({ key: c.key, down: DOWN_FIRST.includes(c.holds) });

/** What a click on a column's name sorts by: its first way, then the other way around. */
export const nextSort = <K extends string>(c: SortColumn<K>, now: ListSort<K>): ListSort<K> => (now.key === c.key ? { key: c.key, down: !now.down } : firstSort(c));

/** The Sort menu's choices: each column both ways. It is how a phone sorts, where rows are cards and have no column names. */
export function sortOptions(columns: SortColumn[], w: ListPageWords["list"]): BarOption[] {
  const said: Record<SortColumn["holds"], [up: string, down: string]> = {
    text: [w.az, w.za],
    date: [w.oldest, w.newest],
    number: [w.least, w.most],
    status: [w.todoFirst, w.doneFirst],
    wait: [w.shortest, w.longest],
    result: [w.shortFirst, w.onTrackFirst],
  };
  return columns.flatMap((c) => {
    const first = firstSort(c);
    return [first, { ...first, down: !first.down }].map((s) => ({ value: sortValue(s), label: w.by(c.short ?? c.label, said[c.holds][s.down ? 1 : 0]) }));
  });
}
