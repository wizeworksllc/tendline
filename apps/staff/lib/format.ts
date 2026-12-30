// Dates, money and units, formatted the same way on every screen.
import type { ServiceUnit, UnitsPeriod } from "@tendline/contracts";
import { staffFormat, staffWords, type Lang } from "@tendline/i18n";

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
/** "$99.10". The same in both languages; f.money matches it. */
export const dollars = (cents: number) => money.format(cents / 100);

const wholeMoney = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
/** "$17,817": for a tile, where the list it opens has the cents. Under a dollar it keeps them, so it never says $0 for money there is. */
export const tileDollars = (cents: number) => (Math.abs(cents) > 0 && Math.abs(cents) < 100 ? dollars(cents) : wholeMoney.format(cents / 100));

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

// Calendar dates (YYYY-MM-DD) are read in UTC so they never shift a day.
const utc = (isoDay: string) => new Date(`${isoDay}T00:00:00Z`);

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

/** "26.5 of 40 h", "48 of 120 units": units in the words billing staff use. sayUsed adds "used" where no heading says it. */
export function unitsOf(used: number, authorized: number, unit: ServiceUnit, period: UnitsPeriod, lang: Lang, sayUsed = false): string {
  const f = staffFormat(lang);
  const w = staffWords(lang).shared;
  const words = (sayUsed ? w.unitsUsedOf : w.unitsOf)(f.number(used, 2), f.number(authorized, 2), unit);
  // D-177: units for each month are this month's.
  return period === "month" ? w.thisMonth(words) : words;
}

/** AUTH-03: "66 units over" when more was used than authorized, else null. */
export function unitsOver(used: number, authorized: number, unit: ServiceUnit, lang: Lang): string | null {
  if (used <= authorized) return null;
  return staffWords(lang).shared.unitsOver(staffFormat(lang).number(used - authorized, 2), unit);
}

/** AUTH-03, CLIENT-01: "27 over" in a narrow column, where "123 of 96 units" already names the unit; else null. */
export function unitsOverShort(used: number, authorized: number, lang: Lang): string | null {
  if (used <= authorized) return null;
  return staffWords(lang).shared.overShort(staffFormat(lang).number(used - authorized, 2));
}

/** A file's size the way people say it: "840 KB", "2.4 MB". */
export function fileSize(bytes: number): string {
  // A file under 1 KB reads as 1 KB: nobody needs the bytes, and "723 bytes" looks like an error.
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
