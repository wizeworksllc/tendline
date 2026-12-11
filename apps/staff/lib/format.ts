// Dates, money and units, formatted the same way on every screen.
import type { ServiceUnit } from "@tendline/contracts";
import { staffFormat, staffWords, type Lang } from "@tendline/i18n";

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
/** "$99.10". The same in both languages; f.money matches it. */
export const dollars = (cents: number) => money.format(cents / 100);

/** Cents from what a person typed: "96.2", "$96.20", "1,250". Null when it is not an amount. */
export function centsFrom(typed: string): number | null {
  const s = typed.replace(/[$,\s]/g, "");
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(s)) return null;
  return Math.round(Number(s) * 100);
}

const perMile = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 3 });
/** EXP-04: a rate per mile from thousandths of a dollar: 725 is "$0.725", 700 is "$0.70". */
export const perMileDollars = (mills: number) => perMile.format(mills / 1000);

/** Thousandths of a dollar from what a person typed: "0.725", "$.70". Null when it is not a rate. */
export function millsFrom(typed: string): number | null {
  const s = typed.replace(/[$,\s]/g, "");
  if (!/^\d{0,2}(\.\d{1,3})?$/.test(s) || !/\d/.test(s)) return null;
  return Math.round(Number(s) * 1000);
}

// Calendar dates (YYYY-MM-DD) are formatted in UTC so they never shift a day.
const day = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });
const shortDay = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const utc = (isoDay: string) => new Date(`${isoDay}T00:00:00Z`);
/** True when a calendar date is in another year than now, so the words must name the year. */
export const otherYear = (isoDay: string) => Number(isoDay.slice(0, 4)) !== new Date().getFullYear();
/** "Dec 1, 2026". English only: screens use f.date (NAV-12). */
export const formatDay = (isoDay: string) => day.format(utc(isoDay));
/** "Dec 1", or "Dec 1, 2027" when it is not this year. English only: screens use f.dateShort (NAV-12). */
export const formatShortDay = (isoDay: string) => (otherYear(isoDay) ? day : shortDay).format(utc(isoDay));

/**
 * Today as YYYY-MM-DD on the browser's clock. For a client component only:
 * server code runs far from the reader, so it uses readerToday() (lib/zone.ts).
 */
export const today = () => new Date().toLocaleDateString("en-CA");

/** Whole days from `from` (the reader's today) to a calendar date; negative when it has passed. */
export const daysUntil = (isoDay: string, from: string) => Math.round((utc(isoDay).getTime() - utc(from).getTime()) / 86_400_000);

/** Age in whole years on `on` (the reader's today). */
export function ageOn(dob: string, on: string): number {
  const [y, m, d] = dob.split("-").map(Number) as [number, number, number];
  const [ty, tm, td] = on.split("-").map(Number) as [number, number, number];
  return ty - y - (tm < m || (tm === m && td < d) ? 1 : 0);
}

/** "26.5 of 40 h", "48 of 120 units": units in the words billing staff use. */
export function unitsOf(used: number, authorized: number, unit: ServiceUnit, lang: Lang): string {
  const f = staffFormat(lang);
  return staffWords(lang).shared.unitsOf(f.number(used, 2), f.number(authorized, 2), unit);
}

/** A file's size the way people say it: "840 KB", "2.4 MB". */
export function fileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} bytes`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
