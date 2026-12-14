// Words, numbers and links for the Reports pages (DASH-01 to DASH-04).
import type { ReportName } from "@tendline/contracts";
import { staffFormat, staffWords, type Lang } from "@tendline/i18n";
import { monthTabs } from "./billing";

/** A report's address with only the filters that are set. */
export function reportHref(name: ReportName, query: Record<string, string | number | null | undefined> = {}): string {
  const params = new URLSearchParams(
    Object.entries(query)
      .filter(([, v]) => v !== null && v !== undefined && v !== "")
      .map(([k, v]) => [k, String(v)]),
  );
  return `/reports/${name}${params.size ? `?${params}` : ""}`;
}

/** The months a monthly report offers, newest first, as select options. */
export function monthOptions(today: string, count: number, lang: Lang) {
  const current = today.slice(0, 7);
  const f = staffFormat(lang);
  const toDate = staffWords(lang).shared.report.monthToDate;
  return monthTabs(current, count).map((m) => ({ value: m, label: f.label(m === current ? toDate(f.month(m)) : f.month(m)) }));
}

/** 1,234.5: at most one decimal. */
export const tenths = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 1 });

/** "12" → "12 h", "12.5" → "12.5 h". */
export const hours = (n: number) => `${tenths(n)} h`;

/** A signed difference with a real minus sign: "+18", "−68". */
export const signed = (n: number) => {
  const r = Math.round(n * 10) / 10;
  return `${r > 0 ? "+" : r < 0 ? "−" : ""}${Math.abs(r).toLocaleString("en-US", { maximumFractionDigits: 1 })}`;
};

/** A share as a whole percent, or an en dash when there is nothing to divide. */
export const percent = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : "–");

/** Minutes as "45 min", "3 h 10 min" or "2 days 4 h". */
export function minutesText(m: number, lang: Lang): string {
  if (m < 60) return `${m} min`;
  if (m < 48 * 60) {
    const h = Math.floor(m / 60);
    const rest = m % 60;
    return rest ? `${h} h ${rest} min` : `${h} h`;
  }
  const d = Math.floor(m / 1440);
  const h = Math.round((m % 1440) / 60);
  const days = staffWords(lang).shared.report.days(d);
  return h ? `${days} ${h} h` : days;
}

/** Rows as CSV text: every field quoted, so commas and quotes in names are safe. */
export function toCsv(rows: (string | number | null)[][]): string {
  return rows.map((r) => r.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\r\n") + "\r\n";
}

/**
 * REF-05: a month table's rows, with each run of empty months folded into one
 * row. A month is kept on its own when it has something in it, when it is the
 * month under way, or when it is the month open below the table.
 */
export type MonthRun<T> = { kind: "month"; row: T } | { kind: "empty"; from: string; to: string };

export function foldEmptyMonths<T extends { month: string }>(rows: T[], empty: (row: T) => boolean, keep: readonly (string | null)[] = []): MonthRun<T>[] {
  const out: MonthRun<T>[] = [];
  for (const row of rows) {
    const last = out.at(-1);
    if (!empty(row) || keep.includes(row.month)) out.push({ kind: "month", row });
    else if (last?.kind === "empty") {
      // The table may run either way; a run always reads oldest to newest.
      if (row.month < last.from) last.from = row.month;
      else last.to = row.month;
    } else out.push({ kind: "empty", from: row.month, to: row.month });
  }
  return out;
}

/** "Jul–Oct 2026", "Nov 2025 – Feb 2026", or "Oct 2026" for one month. */
export function monthRange(from: string, to: string, lang: Lang): string {
  const f = staffFormat(lang);
  if (from === to) return f.monthYear(from);
  if (from.slice(0, 4) === to.slice(0, 4)) return `${f.monthShort(from)}–${f.monthYear(to)}`;
  return `${f.monthYear(from)} – ${f.monthYear(to)}`;
}
