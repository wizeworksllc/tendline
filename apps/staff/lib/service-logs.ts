// D-169: a visit and its service log are one record, so these are the Visits pages' addresses. The old ones
// (/approvals) still open them (next.config.ts). Ids and fixed words only, never a name.
import { VISIT_OPEN_STATUSES, type ApprovalItem, type ClientService, type LocalTime, type VisitDetail } from "@tendline/contracts";

export const LOGS = "/visits/list";

/** One visit's address: a side panel beside whichever page the link is on (D-152). `view` is the list it was opened from, so a decision goes on to the next one waiting. */
export const openLogHref = (id: string, { view }: { view?: string | undefined } = {}) => `/visits/${id}${view ? `?${new URLSearchParams({ view })}` : ""}`;

export const logTemplateHref = (kind: ClientService | null) => `/settings/service-log-templates${kind ? `/${kind}/edit` : ""}`;
export const noteTemplateHref = (kind: ClientService | null) => `/settings/note-templates${kind ? `?service=${kind}` : ""}`;

/** Its log is open and its times were typed, so the office may write and submit it too (D-170). */
export const typedOpen = (v: Pick<VisitDetail, "status" | "checkInMethod">) => v.checkInMethod === "typed" && (VISIT_OPEN_STATUSES as readonly string[]).includes(v.status);
/** Edit visit: before it starts, or while a typed one is open. */
export const canEditVisit = (v: Pick<VisitDetail, "status" | "checkInMethod">) => v.status === "scheduled" || typedOpen(v);

/** A booked visit whose time passed and nobody checked into (VISIT-30). `now` is on the reader's clock. */
export const hasPassed = (v: Pick<VisitDetail, "status" | "scheduledEnd">, now: LocalTime) =>
  v.status === "scheduled" && `${v.scheduledEnd.day}T${v.scheduledEnd.time}` <= `${now.day}T${now.time}`;

/** One line of what was done, for a table: line breaks become spaces. */
export const doneLine = (v: Pick<ApprovalItem, "servicesPerformed">) => v.servicesPerformed?.replace(/\s+/g, " ").trim() || null;
