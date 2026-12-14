// Dates, times, money and units as the staff app shows them, in the reader's
// language (NAV-12). It adds the office's calendar formats to the consultant
// app's, so a time reads the same in both apps.
import { fieldFormat, type FieldFormat } from "../field/format.ts";
import { LOCALES, type Lang } from "../index.ts";

const utc = (isoDay: string) => new Date(`${isoDay}T00:00:00Z`);

export interface StaffFormat extends FieldFormat {
  /** "Dec 1, 2026" · "1 dic 2026". */
  date: (isoDay: string) => string;
  /** "Dec 1", or "Dec 1, 2027" when it is not this year · "1 dic". */
  dateShort: (isoDay: string) => string;
  /** "December 2026" · "diciembre de 2026", from "2026-12". */
  month: (yearMonth: string) => string;
  /** "Dec" · "dic", from "2026-12". */
  monthShort: (yearMonth: string) => string;
  /** "Dec 2026" · "dic 2026", from "2026-12": a month in a narrow table column. */
  monthYear: (yearMonth: string) => string;
  /** The first letter as a capital, for a month or day that stands alone as a tab or heading: "diciembre" → "Diciembre". */
  label: (text: string) => string;
  /** "Dec 1, 2026, 9:40 AM" from an ISO instant, in the reader's zone. */
  stamp: (iso: string, timeZone?: string) => string;
  /** "5 days" · "5 días": a whole number of days. */
  days: (n: number) => string;
}

const made = new Map<Lang, StaffFormat>();

export function staffFormat(lang: Lang): StaffFormat {
  const cached = made.get(lang);
  if (cached) return cached;
  const locale = LOCALES[lang];
  const medium = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" });
  const short = new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", timeZone: "UTC" });
  const month = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" });
  const monthShort = new Intl.DateTimeFormat(locale, { month: "short", timeZone: "UTC" });
  const days = new Intl.NumberFormat(locale, { style: "unit", unit: "day", unitDisplay: "long" });
  const otherYear = (isoDay: string) => Number(isoDay.slice(0, 4)) !== new Date().getFullYear();
  const f: StaffFormat = {
    ...fieldFormat(lang),
    date: (d) => medium.format(utc(d)),
    dateShort: (d) => (otherYear(d) ? medium : short).format(utc(d)),
    month: (ym) => month.format(utc(`${ym}-01`)),
    monthShort: (ym) => monthShort.format(utc(`${ym}-01`)).replace(".", ""),
    monthYear: (ym) => `${monthShort.format(utc(`${ym}-01`)).replace(".", "")} ${ym.slice(0, 4)}`,
    label: (text) => text.charAt(0).toLocaleUpperCase(locale) + text.slice(1),
    stamp: (iso, timeZone) => new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone }).format(new Date(iso)),
    days: (n) => days.format(n),
  };
  made.set(lang, f);
  return f;
}
