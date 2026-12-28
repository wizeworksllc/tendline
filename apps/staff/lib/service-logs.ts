// D-169: a visit and its service log are one record, so these are the Visits pages' addresses. The old ones
// (/approvals) still open them (next.config.ts). Ids and fixed words only, never a name.
import type { ApprovalItem, ClientService, LocalTime, VisitDetail } from "@tendline/contracts";

export const LOGS = "/visits/list";

/** What a visit that already happened starts from in Add visit: the page it was opened on fills in what it knows. */
export interface AddLogStart {
  client?: string | undefined;
  staff?: string | undefined;
  /** A booked visit nobody checked into. */
  visit?: string | undefined;
  /** Only this Regional Center's individuals and services. */
  center?: string | undefined;
  /** A community partner: the location is filled in. */
  facility?: string | undefined;
}
export function addLogHref(start: AddLogStart = {}): string {
  const p = new URLSearchParams([["kind", "past"], ...(Object.entries(start).filter(([, v]) => v) as [string, string][])]);
  return `/visits/new?${p}`;
}

/** One visit's address: a side panel beside whichever page the link is on (D-152). `view` is the list it was opened from, so a decision goes on to the next one waiting. */
export const openLogHref = (id: string, { view }: { view?: string | undefined } = {}) => `/visits/${id}${view ? `?${new URLSearchParams({ view })}` : ""}`;

export const logTemplateHref = (kind: ClientService | null) => `/settings/service-log-templates${kind ? `/${kind}/edit` : ""}`;
export const noteTemplateHref = (kind: ClientService | null) => `/settings/note-templates${kind ? `?service=${kind}` : ""}`;

/** A booked visit whose time passed and nobody checked into: it can still get its log (VISIT-30). `now` is on the reader's clock. */
export const canAddLog = (v: Pick<VisitDetail, "status" | "scheduledEnd">, now: LocalTime) =>
  v.status === "scheduled" && `${v.scheduledEnd.day}T${v.scheduledEnd.time}` <= `${now.day}T${now.time}`;

/** One line of what was done, for a table: line breaks become spaces. */
export const doneLine = (v: Pick<ApprovalItem, "servicesPerformed">) => v.servicesPerformed?.replace(/\s+/g, " ").trim() || null;
