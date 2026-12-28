// The addresses of Visits (D-169) and what its lists share. Ids and fixed words only, never a name.
import { VISIT_OPEN_STATUSES, type MyLogSort, type MyVisitView, type ScheduleView, type VisitDetail, type VisitStage, type VisitSummary } from "@tendline/contracts";
import { visitStage } from "@tendline/domain";
import { usageWords, type FieldWords, type Lang } from "@tendline/i18n";
import type { SortColumn } from "@tendline/ui/list-sort";
import { LOOK_OF } from "@tendline/ui/visit-look";
import type { Tone } from "@/components/state-label";

/** D-155: the columns the person sorts their visits by. state: what a record's lists call the last one (D-161). */
export function logColumns({ lang, t }: { lang: Lang; t: Pick<FieldWords, "serviceLogs"> }, state?: string): Record<MyLogSort, SortColumn<MyLogSort>> {
  const w = t.serviceLogs;
  return {
    client: { key: "client", label: w.individual, holds: "text" },
    visit: { key: "visit", label: w.visit, holds: "date" },
    service: { key: "service", label: w.serviceDone, short: usageWords(lang).service, holds: "text" },
    status: { key: "status", label: state ?? w.status, holds: "status" },
  };
}

/** The list's address: the status, the service it is narrowed to, the page. */
export function visitsHref(view: MyVisitView, opts: { service?: string | undefined; page?: number } = {}): string {
  const q = new URLSearchParams({ ...(view === "all" ? {} : { view }), ...(opts.service ? { service: opts.service } : {}), ...(opts.page && opts.page > 1 ? { page: String(opts.page) } : {}) });
  return q.size ? `/visits?${q}` : "/visits";
}

export type VisitsLook = ScheduleView;
/**
 * The same visits as a list, a week or a month (D-169). What narrows them comes along; `day` is a day in what is on
 * screen, and the look that opens shows the week or month it is in.
 */
export function lookHref(look: VisitsLook, { day, today, ...kept }: { day: string; today: string; view?: string | undefined; service?: string | undefined; client?: string | undefined }): string {
  const month = day.slice(0, 7);
  const at = look === "week" ? (day === today ? {} : { on: day }) : month === today.slice(0, 7) ? {} : { month };
  const q = new URLSearchParams(Object.entries({ ...at, ...kept }).filter(([, v]) => v) as [string, string][]);
  return `/visits${look === "list" ? "" : `/${look}`}${q.size ? `?${q}` : ""}`;
}

/** One visit, from booked to approved: a side panel beside whichever page the link is on (D-152, D-169). */
export const visitHref = (id: string) => `/visits/${id}`;
/** Where a visit opens: its own screen while it runs, the panel before and after. */
export const visitPath = (v: { id: string; status: string; checkOut: unknown }) => (v.status === "in_progress" && !v.checkOut ? `/visits/${v.id}/run` : visitHref(v.id));

/** What Add visit starts from: the page it was pressed on fills in what it knows. */
export interface AddVisitStart {
  /** The day it starts on. */
  on?: string | undefined;
  client?: string | undefined;
  /** Only this Regional Center's individuals and services. */
  center?: string | undefined;
  /** A community partner: the location is filled in. */
  facility?: string | undefined;
}
export function addVisitHref(start: AddVisitStart = {}): string {
  const q = new URLSearchParams(Object.entries(start).filter(([, v]) => v) as [string, string][]);
  return `/visits/new${q.size ? `?${q}` : ""}`;
}

/** D-170: Edit visit: before it starts, or while one with typed times is not submitted. */
export const canEditVisit = (v: Pick<VisitDetail, "status" | "checkInMethod">) => v.status === "scheduled" || (v.checkInMethod === "typed" && (VISIT_OPEN_STATUSES as readonly string[]).includes(v.status));
export const editVisitHref = (id: string) => `/visits/${id}/edit`;

/** D-169: where a visit stands for the person who made it. Billing is the office's, so a billed visit stays approved. */
export const myStage = (v: Pick<VisitSummary, "status" | "late" | "checkOut">): VisitStage => {
  const stage = visitStage(v);
  return stage === "billed" ? "approved" : stage;
};

const TONE: Record<(typeof LOOK_OF)[VisitStage], Tone> = { booked: "muted", now: "muted", attention: "warning", done: "ok", off: "muted" };
/** The badge of a stage. In review waits for somebody else, so it is not done yet. */
export const stageTone = (stage: VisitStage): Tone => (stage === "review" ? "muted" : TONE[LOOK_OF[stage]]);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** An id in an address, or nothing. */
export const uuidParam = (x: string | undefined) => (x && UUID.test(x) ? x : undefined);
