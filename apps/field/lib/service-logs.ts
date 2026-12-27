// The Service logs page's own addresses (VISIT-19, D-148). Ids and fixed words only, never a name.
import type { MyLogSort, ServiceLogView } from "@tendline/contracts";
import { usageWords, type FieldWords, type Lang } from "@tendline/i18n";
import type { SortColumn } from "@tendline/ui/list-sort";

/** D-155: the columns the person sorts their service logs by. state: what a record's lists call the last one (D-161). */
export function logColumns({ lang, t }: { lang: Lang; t: Pick<FieldWords, "serviceLogs"> }, state?: string): Record<MyLogSort, SortColumn<MyLogSort>> {
  const w = t.serviceLogs;
  return {
    client: { key: "client", label: w.individual, holds: "text" },
    visit: { key: "visit", label: w.visit, holds: "date" },
    service: { key: "service", label: w.serviceDone, short: usageWords(lang).service, holds: "text" },
    status: { key: "status", label: state ?? w.status, holds: "status" },
  };
}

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
