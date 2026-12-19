// Days as YYYY-MM-DD on the reader's clock. Plain arithmetic: no time zone moves a day.
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const asDate = (day: string) => new Date(`${day}T12:00:00Z`);
const iso = (d: Date) => d.toISOString().slice(0, 10);

/** A day from the address, or undefined when it is not one. */
export const dayParam = (x: string | undefined) => (x && DAY.test(x) && !Number.isNaN(asDate(x).getTime()) ? iso(asDate(x)) : undefined);

export function addDays(day: string, n: number): string {
  const d = asDate(day);
  d.setUTCDate(d.getUTCDate() + n);
  return iso(d);
}

/** The Monday of a day's week: a week runs Monday to Sunday. */
export const mondayOf = (day: string) => addDays(day, -((asDate(day).getUTCDay() + 6) % 7));

export const monthStart = (day: string) => `${day.slice(0, 7)}-01`;

/** The first day of the month `by` months away. */
export function monthStep(day: string, by: number): string {
  const d = asDate(monthStart(day));
  d.setUTCMonth(d.getUTCMonth() + by);
  return iso(d);
}

export const monthEnd = (day: string) => addDays(monthStep(day, 1), -1);

/** Every day from one to the other, both in. */
export function daysFrom(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}
