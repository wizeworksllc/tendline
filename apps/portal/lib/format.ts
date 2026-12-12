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

/** "(559) 555-0100" as a tel: link. */
export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;

/** "D.K." from "Dana K.": the initials a facility list shows. */
export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => `${p[0]!.toUpperCase()}.`)
    .join("");
}

/** The days between two local days. */
export function daysBetween(from: string, to: string): number {
  return Math.round((asDate(to).getTime() - asDate(from).getTime()) / 86_400_000);
}
