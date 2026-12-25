// The Service logs page's own addresses (VISIT-19, D-148). Ids and fixed words only, never a name.
import type { ServiceLogView } from "@tendline/contracts";

/** The list's address: the view, the service it is narrowed to, the page of All. */
export function serviceLogsHref(view: ServiceLogView, opts: { service?: string | undefined; page?: number } = {}): string {
  const q = new URLSearchParams({ ...(view === "all" ? {} : { view }), ...(opts.service ? { service: opts.service } : {}), ...(opts.page && opts.page > 1 ? { page: String(opts.page) } : {}) });
  return q.size ? `/service-logs?${q}` : "/service-logs";
}

/** One log's address: a side panel beside whichever page the link is on (D-152). */
export const openLogHref = (visitId: string) => `/visits/${visitId}/service-log`;
/** Its form, a modal over it. */
export const editLogHref = (visitId: string) => `${openLogHref(visitId)}/edit`;

/** What Add service log starts from: the page it was pressed on fills in what it knows. */
export interface AddLogStart {
  client?: string | undefined;
  /** A booked visit nobody checked into. */
  visit?: string | undefined;
  /** Only this Regional Center's individuals and services. */
  center?: string | undefined;
  /** A community partner: the location is filled in. */
  facility?: string | undefined;
}
export function addLogHref(start: AddLogStart = {}): string {
  const q = new URLSearchParams(Object.entries(start).filter(([, v]) => v) as [string, string][]);
  return `/service-logs/new${q.size ? `?${q}` : ""}`;
}
