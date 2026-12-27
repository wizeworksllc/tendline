import type { Lang } from "@tendline/i18n";
import { listPageWords } from "@tendline/i18n";
import type { BarPeriod } from "./filter-bar";

const MONTH = /^20\d{2}-(0[1-9]|1[0-2])$/;
/** ?month= when it is a real month, or undefined for every month. */
export const monthAsked = (raw: string | undefined) => (raw && MONTH.test(raw) ? raw : undefined);
const step = (month: string, by: number) => new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1 + by, 1)).toISOString().slice(0, 7);
/** How many months back the menu offers. */
const BACK = 6;

/** D-161: the month of a record's list. It starts on every month, unlike the agency's own list. name: "December 2026". */
export function monthPeriod(month: string | undefined, thisMonth: string, name: (month: string) => string, lang: Lang): BarPeriod {
  const w = listPageWords(lang).bar;
  return {
    label: w.month,
    value: month ? name(month) : w.allMonths,
    ...(month ? { before: { month: step(month, -1) }, after: { month: step(month, 1) }, reset: { month: "" } } : {}),
    choices: [{ label: w.allMonths, changes: { month: "" }, on: !month }, ...Array.from({ length: BACK }, (_, n) => step(thisMonth, -n)).map((m) => ({ label: name(m), changes: { month: m }, on: m === month }))],
  };
}
