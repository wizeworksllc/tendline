// REF-04: the referral response clock. 24 hours that do not count weekends or
// the agency's holidays. Times are the agency's local "YYYY-MM-DDTHH:MM", so a
// clock that crosses a daylight-saving change still reads as a full day.

const DAY = 24 * 60;

const dayOf = (iso: string) => new Date(`${iso}T00:00:00Z`);
const nextDay = (iso: string) => {
  const d = dayOf(iso);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
};
const minuteOf = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
const clock = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

/** Saturday, Sunday or a holiday: the clock does not run. */
/** REF-01: the reference a coordinator quotes, from the referral's ID: "R-4F7Q-2A1B". Never a name. */
export function referralReference(id: string): string {
  const hex = id.replace(/-/g, "").slice(0, 8).toUpperCase();
  return `R-${hex.slice(0, 4)}-${hex.slice(4)}`;
}

export function isDayOff(day: string, holidays: ReadonlySet<string>): boolean {
  const weekday = dayOf(day).getUTCDay();
  return weekday === 0 || weekday === 6 || holidays.has(day);
}

/**
 * When a referral received at `received` must be answered: `hours` later,
 * counting only working days. A referral that arrives on a day off starts its
 * clock at midnight of the next working day.
 */
export function respondBy(received: string, holidays: ReadonlySet<string>, hours = 24): string {
  let day = received.slice(0, 10);
  let minute = minuteOf(received.slice(11, 16));
  let left = hours * 60;
  for (;;) {
    if (isDayOff(day, holidays)) {
      day = nextDay(day);
      minute = 0;
      continue;
    }
    if (left <= DAY - minute) {
      const end = minute + left;
      // Exactly midnight reads as the start of the next day.
      return end === DAY ? `${nextDay(day)}T00:00` : `${day}T${clock(end)}`;
    }
    left -= DAY - minute;
    day = nextDay(day);
    minute = 0;
  }
}
