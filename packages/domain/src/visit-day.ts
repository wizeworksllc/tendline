// VISIT-38 (D-180): the times of a day of visits at one location, back to back.

/** A row of the day: a visit or a break that lasts `minutes`, or a visit that started and keeps its own times. */
export type DayRow = { minutes: number; fixed?: { start: string; end: string } | undefined };

/** Where each row of the day falls. `clash`: it starts before the row above it ends. `late`: it runs past midnight. */
export type DayTime = { start: string; end: string; clash: boolean; late: boolean };

const toMinutes = (clock: string) => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3, 5));
const toClock = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

/**
 * From the time the day starts, each row starts when the one above ends. A visit that started keeps its times, and the
 * rows after it follow from its end; one that the rows above run into is a clash.
 */
export function dayTimes(dayStarts: string, rows: readonly DayRow[]): DayTime[] {
  let t = toMinutes(dayStarts);
  return rows.map((r) => {
    if (r.fixed) {
      const start = toMinutes(r.fixed.start);
      const out = { start: r.fixed.start, end: r.fixed.end, clash: t > start, late: false };
      t = Math.max(t, toMinutes(r.fixed.end));
      return out;
    }
    const start = t;
    t += r.minutes;
    return { start: toClock(start), end: toClock(t), clash: false, late: t >= 24 * 60 };
  });
}

/** Minutes from one clock time to a later one on the same day. */
export const minutesFrom = (start: string, end: string): number => toMinutes(end) - toMinutes(start);
