// VISIT-01 (D-131, form pages): Schedule visit is a page of its own. Every way in
// says what to start from in the address: the day, a person, an individual, and
// the screen it came from, so Cancel goes back there. Ids and fixed words only:
// never a name.

/** The screens with a Schedule visit button, and where Cancel goes back to. */
export const SCHEDULE_FROM = {
  today: "/today",
  day: "/visits",
  list: "/visits/list",
  map: "/visits/map",
  week: "/visits/week",
} as const;
export type ScheduleFrom = keyof typeof SCHEDULE_FROM;

export interface ScheduleStart {
  day?: string | undefined;
  staff?: string | undefined;
  client?: string | undefined;
  from?: ScheduleFrom | undefined;
}

/** The address of the Schedule visit page, starting from these. */
export function scheduleHref(start: ScheduleStart): string {
  const p = new URLSearchParams(Object.entries(start).filter(([, v]) => v) as [string, string][]);
  return `/visits/new${p.size ? `?${p}` : ""}`;
}

/** Where Cancel goes: the individual's record, the screen named, or the schedule. */
export function scheduleBack(start: Pick<ScheduleStart, "client" | "from">): string {
  if (start.client) return `/individuals/${start.client}`;
  return start.from ? SCHEDULE_FROM[start.from] : SCHEDULE_FROM.day;
}

/** Only a screen on the list counts. */
export const scheduleFrom = (raw: string | undefined): ScheduleFrom | undefined => (raw && Object.hasOwn(SCHEDULE_FROM, raw) ? (raw as ScheduleFrom) : undefined);
