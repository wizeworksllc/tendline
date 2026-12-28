// VISIT-01, D-169: Add visit is one form over the page it was pressed on. Every way in says what to start from in the
// address: the day, a person, an individual, a place, and the page to go back to. Ids and fixed words only, never a name.

/** The pages with an Add visit button, and where Cancel goes back to when the form was opened by its own address. */
export const VISIT_FROM = {
  today: "/today",
  day: "/visits",
  list: "/visits/list",
  map: "/visits/map",
  week: "/visits/week",
} as const;
export type VisitFrom = keyof typeof VISIT_FROM;

/** book: still to come. past: it happened and nobody checked in, so the times are typed (VISIT-30). */
export const VISIT_KINDS = ["book", "past"] as const; // slop-ok: this form's own two halves, never stored
export type VisitKind = (typeof VISIT_KINDS)[number];

export interface AddVisitStart {
  kind?: VisitKind | undefined;
  day?: string | undefined;
  staff?: string | undefined;
  client?: string | undefined;
  /** Only this Regional Center's individuals and services. */
  center?: string | undefined;
  /** A community partner: the place is filled in. */
  facility?: string | undefined;
  from?: VisitFrom | undefined;
}

/** The address of Add visit, starting from these. */
export function addVisitHref(start: AddVisitStart = {}): string {
  const p = new URLSearchParams(Object.entries(start).filter(([, v]) => v) as [string, string][]);
  return `/visits/new${p.size ? `?${p}` : ""}`;
}

/** Where Cancel goes: the individual's record, the page named, or the list. */
export function addVisitBack(start: Pick<AddVisitStart, "client" | "from">): string {
  if (start.client) return `/individuals/${start.client}`;
  return start.from ? VISIT_FROM[start.from] : VISIT_FROM.list;
}

/** Only a page on the list counts. */
export const visitFrom = (raw: string | undefined): VisitFrom | undefined => (raw && Object.hasOwn(VISIT_FROM, raw) ? (raw as VisitFrom) : undefined);
