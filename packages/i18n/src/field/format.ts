// Times, days, amounts and counts as the consultant app shows them, in the
// person's language (VISIT-11). Times come as the reader's own "HH:MM" and days
// as "YYYY-MM-DD" (D-26), so nothing here moves a time between zones.
import type { LocalTime, ServiceUnit } from "@tendline/contracts";
import { LOCALES, type Lang } from "../index.ts";

const utc = (isoDay: string) => new Date(`${isoDay}T00:00:00Z`);
const tomorrowOf = (isoDay: string) => new Date(utc(isoDay).getTime() + 86_400_000).toISOString().slice(0, 10);

/** One language's formatting. Make it once per language with fieldFormat(). */
export interface FieldFormat {
  /** "9:00 AM" · "9:00 a. m." from "09:00". */
  clock: (time: string) => string;
  /** "9:00–10:30 AM", or "11:30 AM–1:00 PM" across noon. */
  clockRange: (start: string, end: string) => string;
  /** "Tuesday, March 2" · "martes, 2 de marzo". */
  longDay: (isoDay: string) => string;
  /** "Mon, Mar 1" · "lun, 1 mar". */
  shortDay: (isoDay: string) => string;
  /** "today", "tomorrow" or "Monday, December 21". Wrap it in label() where it starts a line. */
  day: (isoDay: string, today: string) => string;
  /** "Nov 23" · "23 nov": a day on a chart or beside a value. */
  monthDay: (isoDay: string) => string;
  /** "November 3, 2026" · "3 de noviembre de 2026": a date that can be in another year. */
  date: (isoDay: string) => string;
  /** "Mon" · "lun", for a column of days. */
  weekday: (isoDay: string) => string;
  /** "December 2026" · "diciembre de 2026" from "2026-12". Wrap it in label() where it starts a line. */
  month: (isoMonth: string) => string;
  /** "Dec 2026" · "dic 2026": a month where there is little room. */
  monthYear: (isoMonth: string) => string;
  /** "42 min", "1 h 12 min". */
  duration: (minutes: number) => string;
  /** "380 feet", "0.4 miles": how far, in feet under a tenth of a mile. */
  distance: (meters: number) => string;
  /** "1.25 h", "5 units" · "5 unidades", "1 visit" · "1 visita". */
  units: (units: number, unit: ServiceUnit) => string;
  /** What a visit bills, as time where the unit is time: "30 min", "1 h 15 min"; "1 day", "1 visit" otherwise. */
  billed: (units: number, unit: ServiceUnit) => string;
  /** "$1.74" from cents. */
  money: (cents: number) => string;
  /** "2.4 mi". */
  miles: (n: number) => string;
  /** A caller's number as people write it: "+16615550187" → "(661) 555-0187". A number from outside the US stays as it came. */
  phone: (raw: string) => string;
  /** A number in this language: "1,234.5" · "1,234.5" (US Spanish keeps the point). */
  number: (n: number, digits?: number) => string;
  /** "8:00 AM" today, "tomorrow, 8:00 AM", or "Sat, Dec 12, 8:00 AM" further out: for a line that already says the day is today. */
  when: (t: LocalTime, today: string) => string;
  /**
   * Always names the day, day first: "today, 10:30 AM", "tomorrow, 9:00 AM", "Thu, Dec 17, 8:45 AM".
   * For a list whose rows fall on different days (a client's next visit). Wrap it in label() where it starts a line.
   */
  dayTime: (t: LocalTime, today: string) => string;
  /** "Saved 8:47 AM", or the day when it was not today. */
  saved: (t: LocalTime, today: string) => string;
  /** The first letter as a capital, for a day that starts a line or heading: "viernes, 11 de diciembre" → "Viernes, 11 de diciembre". */
  label: (text: string) => string;
}

const METERS_PER_MILE = 1609.344;
const FEET_PER_METER = 3.28084;

const made = new Map<Lang, FieldFormat>();

export function fieldFormat(lang: Lang): FieldFormat {
  const cached = made.get(lang);
  if (cached) return cached;
  const locale = LOCALES[lang];
  const es = lang === "es";
  const long = new Intl.DateTimeFormat(locale, { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });
  const short = new Intl.DateTimeFormat(locale, { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
  const monthDay = new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", timeZone: "UTC" });
  const full = new Intl.DateTimeFormat(locale, { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
  const dayName = new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" });
  const monthOnly = new Intl.DateTimeFormat(locale, { month: "short", timeZone: "UTC" });
  const monthYear = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" });
  const tenths = new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
  // A no-break space keeps "8:00 a. m." on one line: a phone never shows "a." and "m." apart.
  const NB = "\u00a0";
  const am = es ? `a.${NB}m.` : "AM";
  const pm = es ? `p.${NB}m.` : "PM";
  const parts = (time: string) => {
    const [h, m] = time.split(":").map(Number) as [number, number];
    return { text: `${h % 12 || 12}:${String(m).padStart(2, "0")}`, half: h < 12 ? am : pm };
  };
  const clock = (time: string) => {
    const p = parts(time);
    return `${p.text}${NB}${p.half}`;
  };
  const shortDay = (isoDay: string) => short.format(utc(isoDay)).replace(/\./g, "");
  const f: FieldFormat = {
    clock,
    clockRange: (start, end) => {
      const a = parts(start);
      const b = parts(end);
      return a.half === b.half ? `${a.text}–${b.text}${NB}${b.half}` : `${a.text}${NB}${a.half}–${b.text}${NB}${b.half}`;
    },
    longDay: (isoDay) => long.format(utc(isoDay)),
    shortDay,
    day: (isoDay, today) => (isoDay === today ? (es ? "hoy" : "today") : isoDay === tomorrowOf(today) ? (es ? "mañana" : "tomorrow") : long.format(utc(isoDay))),
    monthDay: (isoDay) => monthDay.format(utc(isoDay)).replace(/\./g, ""),
    date: (isoDay) => full.format(utc(isoDay)),
    weekday: (isoDay) => dayName.format(utc(isoDay)).replace(/\./g, ""),
    month: (isoMonth) => monthYear.format(utc(`${isoMonth}-01`)),
    monthYear: (isoMonth) => `${monthOnly.format(utc(`${isoMonth}-01`)).replace(".", "")} ${isoMonth.slice(0, 4)}`,
    duration: (minutes) => {
      const m = Math.max(0, Math.round(minutes));
      if (m < 60) return `${m} min`;
      return m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} h`;
    },
    distance: (meters) => {
      const miles = Math.round((meters / METERS_PER_MILE) * 10) / 10;
      if (meters < METERS_PER_MILE / 10) return `${Math.round((meters * FEET_PER_METER) / 10) * 10} ${es ? "pies" : "feet"}`;
      return `${miles.toLocaleString(locale)} ${es ? (miles === 1 ? "milla" : "millas") : miles === 1 ? "mile" : "miles"}`;
    },
    units: (units, unit) => {
      const n = units.toLocaleString(locale, { maximumFractionDigits: 2 });
      const one = units === 1;
      if (unit === "hour") return `${n} ${es ? (one ? "hora" : "horas") : one ? "hour" : "hours"}`;
      if (unit === "15min") return `${n} ${es ? (one ? "unidad" : "unidades") : one ? "unit" : "units"}`;
      if (unit === "day") return `${n} ${es ? (one ? "día" : "días") : one ? "day" : "days"}`;
      return `${n} ${es ? (one ? "visita" : "visitas") : one ? "visit" : "visits"}`;
    },
    billed: (units, unit) => (unit === "15min" ? f.duration(units * 15) : unit === "hour" ? f.duration(units * 60) : f.units(units, unit)),
    money: (cents) => money.format(cents / 100),
    miles: (n) => `${tenths.format(n)} mi`,
    phone: (raw) => {
      const d = raw.replace(/\D/g, "");
      const us = d.length === 11 && d.startsWith("1") ? d.slice(1) : d.length === 10 && !raw.trim().startsWith("+") ? d : null;
      return us ? `(${us.slice(0, 3)}) ${us.slice(3, 6)}-${us.slice(6)}` : raw;
    },
    number: (n, digits = 0) => n.toLocaleString(locale, { maximumFractionDigits: digits }),
    when: (t, today) => (t.day === today ? clock(t.time) : f.dayTime(t, today)),
    dayTime: (t, today) => {
      if (t.day === today) return `${es ? "hoy" : "today"}, ${clock(t.time)}`;
      if (t.day === tomorrowOf(today)) return `${es ? "mañana" : "tomorrow"}, ${clock(t.time)}`;
      return `${shortDay(t.day)}, ${clock(t.time)}`;
    },
    saved: (t, today) => (es ? `Guardado ${t.day === today ? clock(t.time) : shortDay(t.day)}` : `Saved ${t.day === today ? clock(t.time) : shortDay(t.day)}`),
    label: (text) => text.charAt(0).toLocaleUpperCase(locale) + text.slice(1),
  };
  made.set(lang, f);
  return f;
}
