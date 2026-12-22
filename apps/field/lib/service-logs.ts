// The Service logs page's own rules (VISIT-19, D-99, D-128): its addresses, and
// the weeks the approved visits fall under.
import { SERVICE_LOG_OWED_GROUPS, type MyServiceLogRow, type ServiceLogView, type VisitSummary } from "@tendline/contracts";
import { addDays, mondayOf } from "./days";

/** The list's address: the tab, a visit opened beside it, and Approved's individual. */
export function serviceLogsHref(view: ServiceLogView, opts: { open?: string; client?: string | null } = {}): string {
  const q = new URLSearchParams({ ...(view === "todo" ? {} : { view }), ...(opts.client ? { client: opts.client } : {}), ...(opts.open ? { open: opts.open } : {}) });
  return q.size ? `/service-logs?${q}` : "/service-logs";
}

export type LogHeading = MyServiceLogRow["group"] | "thisWeek" | "lastWeek" | "earlier";

/** The parts of a row these rules read. */
type LogFacts = Pick<MyServiceLogRow, "group" | "approvedAt"> & { visit: Pick<VisitSummary, "id" | "scheduledStart"> };

/** The day an approved visit counts from: the day it was approved, else the visit's. */
const approvedDay = (n: LogFacts) => (n.approvedAt ?? n.visit.scheduledStart).day;

/** The rows under their headings, in the order the API gave them. Approved goes by the week it was approved. */
export function groupLogs<T extends LogFacts>(rows: T[], today: string): { heading: LogHeading; rows: T[] }[] {
  const monday = mondayOf(today);
  const out: { heading: LogHeading; rows: T[] }[] = [];
  for (const n of rows) {
    const day = approvedDay(n);
    const heading: LogHeading = n.group !== "approved" ? n.group : day >= monday ? "thisWeek" : day >= addDays(monday, -7) ? "lastWeek" : "earlier";
    const last = out.at(-1);
    if (last?.heading === heading) last.rows.push(n);
    else out.push({ heading, rows: [n] });
  }
  return out;
}

/** The visit to open after this one is submitted: the next one still owed, else none. */
export function nextOwed(rows: LogFacts[], id: string): string | null {
  const owed = rows.filter((n) => (SERVICE_LOG_OWED_GROUPS as readonly string[]).includes(n.group));
  const at = owed.findIndex((n) => n.visit.id === id);
  return (owed.slice(at + 1).find((n) => n.visit.id !== id) ?? owed.find((n) => n.visit.id !== id))?.visit.id ?? null;
}
