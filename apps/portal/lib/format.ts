// Dates and times as the portal shows them, in the person's language. The API
// sends the agency's local day ("2026-03-03") and clock ("08:00"); nothing here
// moves them between time zones.
import { LOCALES, type Lang } from "@tendline/i18n";

const asDate = (day: string) => new Date(`${day}T12:00:00Z`);

/** "March 3" this year, "March 3, 2025" otherwise. */
export function longDay(day: string, lang: Lang, today: string): string {
  const sameYear = day.slice(0, 4) === today.slice(0, 4);
  return asDate(day).toLocaleDateString(LOCALES[lang], { month: "long", day: "numeric", ...(sameYear ? {} : { year: "numeric" }), timeZone: "UTC" });
}

/** A visit's day as a tile: "WED" (or "MIÉ") over "3". */
export function dayTile(day: string, lang: Lang): { weekday: string; date: string } {
  const d = asDate(day);
  return {
    weekday: d.toLocaleDateString(LOCALES[lang], { weekday: "short", timeZone: "UTC" }).replace(/\.$/, "").toLocaleUpperCase(LOCALES[lang]),
    date: d.toLocaleDateString(LOCALES[lang], { day: "numeric", timeZone: "UTC" }),
  };
}

/** "Wed, March 3" in English; the day in full in Spanish ("miércoles, 3 de marzo"), as the Spanish mockups write it. */
export function weekday(day: string, lang: Lang): string {
  return asDate(day).toLocaleDateString(LOCALES[lang], { weekday: lang === "es" ? "long" : "short", month: "long", day: "numeric", timeZone: "UTC" });
}

/** The first letter as a capital, for a day that starts a line or a cell: "lunes, 7 de diciembre" → "Lunes, 7 de diciembre". */
export function label(text: string, lang: Lang): string {
  return text.charAt(0).toLocaleUpperCase(LOCALES[lang]) + text.slice(1);
}

/** "8:00 AM" in English, "8:00 a. m." in Spanish. */
export function clock(time: string, lang: Lang): string {
  const [h, m] = time.split(":").map(Number);
  return new Date(Date.UTC(2000, 0, 1, h, m)).toLocaleTimeString(LOCALES[lang], { hour: "numeric", minute: "2-digit", timeZone: "UTC" });
}

/** "11 PM" and "7:30 AM" in English, "11 p.m." in Spanish: a time in a narrow cell, the minutes only when they are not :00. */
export function shortClock(time: string, lang: Lang): string {
  const [h, m] = time.split(":").map(Number);
  return new Date(Date.UTC(2000, 0, 1, h, m)).toLocaleTimeString(LOCALES[lang], { hour: "numeric", ...(m ? { minute: "2-digit" } : {}), timeZone: "UTC" });
}

/** "(559) 555-0100" as a tel: link. */
export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;

/** The days between two local days. */
export function daysBetween(from: string, to: string): number {
  return Math.round((asDate(to).getTime() - asDate(from).getTime()) / 86_400_000);
}

/** "Wed, Dec 23" in English, "mié, 23 dic" in Spanish: a day in a table cell or beside a time. */
export function shortDay(day: string, lang: Lang): string {
  return asDate(day).toLocaleDateString(LOCALES[lang], { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
}

/** "December 2026" in English, "diciembre de 2026" in Spanish. */
export function monthName(day: string, lang: Lang): string {
  return asDate(day).toLocaleDateString(LOCALES[lang], { month: "long", year: "numeric", timeZone: "UTC" });
}

/** "Mon" in English, "lun" in Spanish: a column of a week. */
export function dayOfWeek(day: string, lang: Lang): string {
  return asDate(day).toLocaleDateString(LOCALES[lang], { weekday: "short", timeZone: "UTC" });
}

/** "Dec 1" this year, "Dec 1, 2025" otherwise: a day on a chart's axis or a point (GOAL-06). */
export function shortDate(day: string, lang: Lang, today: string): string {
  const sameYear = day.slice(0, 4) === today.slice(0, 4);
  return asDate(day).toLocaleDateString(LOCALES[lang], { month: "short", day: "numeric", ...(sameYear ? {} : { year: "numeric" }), timeZone: "UTC" });
}
