// SCHED-03, SCHED-04: a week of times as lines to read, one a day in week
// order, each day's stretches joined: "9:00 AM to 12:00 PM, 1:00 PM to 5:00 PM".
import { WEEKDAYS, type AvailabilityWindow, type ClientAvailabilityKind, type Weekday } from "@tendline/contracts";

export function weekLines(windows: readonly AvailabilityWindow[], range: (from: string, to: string) => string): Array<{ weekday: Weekday; times: string }> {
  return WEEKDAYS.flatMap((d) => {
    const on = windows.filter((w) => w.weekday === d).sort((a, b) => a.starts.localeCompare(b.starts));
    return on.length ? [{ weekday: d, times: on.map((w) => range(w.starts, w.ends)).join(", ") }] : [];
  });
}

/** The agency's zone as people read it ("PST"), for "times are on the agency's clock" (D-80). */
export function zoneName(zone: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { timeZone: zone, timeZoneName: "short" }).formatToParts(new Date()).find((p) => p.type === "timeZoneName")?.value ?? zone;
}

/** The windows a form sent, zipped back from its repeated fields. Rows with a missing part are dropped. */
export function readWeek(form: FormData, withKind: boolean): Array<AvailabilityWindow & { kind?: ClientAvailabilityKind }> {
  const days = form.getAll("weekday").map(String);
  const starts = form.getAll("starts").map(String);
  const ends = form.getAll("ends").map(String);
  const kinds = form.getAll("kind").map(String);
  return days
    .map((d, i) => ({
      weekday: Number(d) as Weekday,
      starts: starts[i] ?? "",
      ends: ends[i] ?? "",
      ...(withKind ? { kind: (kinds[i] ?? "suits") as ClientAvailabilityKind } : {}),
    }))
    .filter((w) => w.starts && w.ends);
}
