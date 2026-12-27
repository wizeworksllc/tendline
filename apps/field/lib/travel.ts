// Mileage and expenses (EXP-05, D-101, D-159): the month's rows by what they pay for.
import { listSort, sortRows, type TravelRow } from "@tendline/contracts";
import type { FieldWords } from "@tendline/i18n";
import type { SortColumn } from "@tendline/ui/list-sort";

/** ?show=: all of it, the rows with miles, or the ones with an expense. */
export const PAY_SHOWS = ["all", "miles", "expenses"] as const; // slop-ok: the columns of this one table
export type PayShow = (typeof PAY_SHOWS)[number];
const TRAVEL_SORTS = ["work", "day", "miles", "expenses", "pays"] as const; // slop-ok: the columns of this one table
type TravelSort = (typeof TRAVEL_SORTS)[number];
/** The newest day first. */
export const TRAVEL_START = "-day";

type Row = Pick<TravelRow, "name" | "day" | "miles" | "mileageCents" | "expenses">;
const expenseCents = (x: Pick<Row, "expenses">) => x.expenses.reduce((n, e) => n + e.amountCents, 0);
export const payCents = (x: Pick<Row, "expenses" | "mileageCents">) => (x.mileageCents ?? 0) + expenseCents(x);

export const travelColumns = ({ travel: w }: Pick<FieldWords, "travel">): Record<TravelSort, SortColumn<TravelSort>> => ({
  work: { key: "work", label: w.visit, holds: "text" },
  day: { key: "day", label: w.day, holds: "date" },
  miles: { key: "miles", label: w.miles, holds: "number" },
  expenses: { key: "expenses", label: w.expenses, holds: "number" },
  pays: { key: "pays", label: w.pays, holds: "number" },
});

export function travelRows<T extends Row>(rows: T[], show: PayShow, sort: string | undefined): T[] {
  return sortRows(rows.filter((x) => show === "all" || (show === "miles" ? x.miles > 0 : x.expenses.length > 0)), listSort(sort, TRAVEL_SORTS, TRAVEL_START), {
    work: (x) => x.name,
    day: (x) => x.day,
    miles: (x) => x.miles,
    expenses: expenseCents,
    pays: payCents,
  });
}
