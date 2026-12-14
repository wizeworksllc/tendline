import type { LocalTime } from "@tendline/contracts";
import { LOCALES, type Lang } from "@tendline/i18n";

/** "Friday, December 11 at 12:12 PM", in the agency's own clock (the API sends local times). */
export function dueText(t: LocalTime, lang: Lang): string {
  const d = new Date(`${t.day}T${t.time}:00Z`);
  // Exactly midnight is the end of the day before: "Tuesday at 12:00 AM" reads as Tuesday.
  if (t.time === "00:00") {
    const before = new Date(d.getTime() - 60_000).toLocaleDateString(LOCALES[lang], { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });
    return lang === "es" ? `final del ${before}` : `the end of ${before}`;
  }
  const day = d.toLocaleDateString(LOCALES[lang], { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });
  const time = d.toLocaleTimeString(LOCALES[lang], { hour: "numeric", minute: "2-digit", timeZone: "UTC" });
  return lang === "es" ? `${day} a las ${time}` : `${day} at ${time}`;
}

/**
 * WEB-02: a phone number the site may print, or null. A number that cannot be
 * dialed in North America (too short, an area code that starts with 0 or 1,
 * or one digit repeated, such as "(000) 000-0000") is a placeholder: the site
 * leaves the line out instead of showing it.
 */
export function dialable(phone: string | null | undefined): string | null {
  if (!phone) return null;
  let digits = phone.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("1")) digits = digits.slice(1);
  if (digits.length !== 10) return null;
  if (/^[01]/.test(digits) || /^(\d)\1{9}$/.test(digits)) return null;
  return phone.trim();
}

/** A phone number as a tel: link: digits and a leading plus only. */
export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;

/** "December 11, 2026": a day the API sent, shown as it is (no time zone move). */
export function longDay(day: string, lang: Lang): string {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString(LOCALES[lang], { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
}
