// SCHED-03, SCHED-04: a week of times as lines to read, one a day in week
// order, each day's stretches joined: "9:00 AM to 12:00 PM, 1:00 PM to 5:00 PM".
import { CLIENT_AVAILABILITY_KINDS, WEEKDAYS, type AvailabilityWindow, type ClientAvailabilityKind, type ClientAvailabilityWindow, type Weekday } from "@tendline/contracts";

export function weekLines(windows: readonly AvailabilityWindow[], range: (from: string, to: string) => string): Array<{ weekday: Weekday; times: string }> {
  return WEEKDAYS.flatMap((d) => {
    const on = windows.filter((w) => w.weekday === d).sort((a, b) => a.starts.localeCompare(b.starts));
    return on.length ? [{ weekday: d, times: on.map((w) => range(w.starts, w.ends)).join(", ") }] : [];
  });
}

/**
 * D-127: a week's lines with the days in a row that share their times joined,
 * so a day program reads "Mon to Fri: 8:00 AM to 3:00 PM" and not five lines.
 */
export function dayRuns(lines: ReadonlyArray<{ weekday: Weekday; times: string }>): Array<{ first: Weekday; last: Weekday; times: string }> {
  const runs: Array<{ first: Weekday; last: Weekday; times: string }> = [];
  for (const l of lines) {
    const prev = runs.at(-1);
    if (prev && prev.times === l.times && prev.last + 1 === l.weekday) prev.last = l.weekday;
    else runs.push({ first: l.weekday, last: l.weekday, times: l.times });
  }
  return runs;
}

/**
 * SCHED-04: a client's week as lines to read, one a day, the times that suit
 * then the times to avoid: "Suits: 2:00 PM to 7:00 PM · Avoid: 4:00 PM to 5:00 PM".
 */
export function clientWeekLines(
  windows: readonly ClientAvailabilityWindow[],
  range: (from: string, to: string) => string,
  words: { suits: string; avoid: string },
): Array<{ weekday: Weekday; times: string; parts: string[] }> {
  return WEEKDAYS.flatMap((d) => {
    const parts = CLIENT_AVAILABILITY_KINDS.flatMap((kind) => {
      const of = windows.filter((w) => w.weekday === d && w.kind === kind).sort((a, b) => a.starts.localeCompare(b.starts));
      return of.length ? [`${words[kind]}: ${of.map((w) => range(w.starts, w.ends)).join(", ")}`] : [];
    });
    return parts.length ? [{ weekday: d, times: parts.join(" · "), parts }] : [];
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
