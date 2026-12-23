// Dates, sizes and counts, as the console shows them. Times are on the
// reader's own clock (D-26), read from the cookie the layout keeps.
import { readerZone } from "./zone";

const count = new Intl.NumberFormat("en-US");
export const num = (n: number) => count.format(n);

/** 1.2 GB, 340 MB, 12 KB. */
export function bytes(n: number): string {
  if (n < 1024) return `${n} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let v = n / 1024;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v >= 10 ? Math.round(v) : v.toFixed(1)} ${units[i]}`;
}

/** "December 2026" from "2026-12". */
export const monthName = (ym: string) =>
  new Date(`${ym}-01T12:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

/** "Feb 14, 2027" from "2027-02-14": a plain day, the same on every clock. */
export const plainDay = (ymd: string) =>
  new Date(`${ymd}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

/** "Tuesday, December 22" from "2026-12-22": the day under the home's title (D-132). */
export const longDay = (ymd: string) =>
  new Date(`${ymd}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });

/** "2027-02-14" for the reader's own today. */
export async function readerToday(): Promise<string> {
  const zone = (await readerZone()) ?? undefined;
  return new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: zone }).format(new Date());
}

/** The time helpers for this request's reader. */
export async function clock() {
  const zone = (await readerZone()) ?? undefined;
  const day = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: zone });
  const at = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: zone });
  const time = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: zone });
  const now = Date.now();
  return {
    /** Mar 2, 2027 */
    day: (iso: string) => day.format(new Date(iso)),
    /** Mar 2, 3:15 PM */
    at: (iso: string) => at.format(new Date(iso)),
    /** 3:15 PM */
    time: (iso: string) => time.format(new Date(iso)),
    /** "12 minutes ago", "3 hours ago", "4 days ago", else the day. */
    ago(iso: string): string {
      const mins = Math.round((now - new Date(iso).getTime()) / 60_000);
      if (mins < 1) return "Just now";
      if (mins < 60) return `${mins} minute${mins === 1 ? "" : "s"} ago`;
      const hours = Math.round(mins / 60);
      if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
      const days = Math.round(hours / 24);
      if (days < 14) return `${days} day${days === 1 ? "" : "s"} ago`;
      return day.format(new Date(iso));
    },
    /** "2 h 40 min left" until a moment. */
    left(iso: string): string {
      const mins = Math.max(0, Math.round((new Date(iso).getTime() - now) / 60_000));
      const h = Math.floor(mins / 60);
      return h ? `${h} h ${mins % 60} min left` : `${mins} min left`;
    },
  };
}
