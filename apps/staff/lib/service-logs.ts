// D-146: the Service logs pages' addresses and states. The address keeps the
// words people already bookmarked (/approvals). Ids and fixed words only, never a name.
import type { ApprovalItem, ClientService, LocalTime, VisitDetail, VisitStatus } from "@tendline/contracts";
import { staffWords, terms, type Lang } from "@tendline/i18n";
import type { Tone } from "@/components/state-label";

export const LOGS = "/approvals";

/** What Add service log starts from: the page it was opened on fills in what it knows. */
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
  const p = new URLSearchParams(Object.entries(start).filter(([, v]) => v) as [string, string][]);
  return `${LOGS}/new${p.size ? `?${p}` : ""}`;
}

/**
 * One log's address. `listed` (D-148): over the list, which keeps its own address behind it. Else over whichever page
 * the link is on. `view` is the list it was opened from, so a decision goes on to the next one waiting.
 */
export function openLogHref(id: string, { view, listed = false }: { view?: string; listed?: boolean } = {}): string {
  const q = new URLSearchParams({ ...(view ? { view } : {}), ...(listed ? { open: id } : {}) });
  return `${LOGS}${listed ? "" : `/${id}`}${q.size ? `?${q}` : ""}`;
}

export const logTemplateHref = (kind: ClientService | null) => `/settings/service-log-templates${kind ? `/${kind}/edit` : ""}`;
export const noteTemplateHref = (kind: ClientService | null) => `/settings/note-templates${kind ? `?service=${kind}` : ""}`;

/** Where a visit's log stands, as its badge says it. */
export function logState(status: VisitStatus, lang: Lang): { text: string; tone: Tone } {
  const t = terms(lang);
  if (status === "scheduled") return { text: staffWords(lang).serviceLogs.noLog, tone: "warning" };
  if (status === "in_progress") return { text: t.approvalView.todo, tone: "warning" };
  if (status === "submitted") return { text: t.approvalView.review, tone: "waiting" };
  if (status === "sent_back") return { text: t.visitStatus.sent_back, tone: "error" };
  return { text: t.visitStatus[status], tone: status === "cancelled" || status === "missed" ? "muted" : "ok" };
}

/** A booked visit whose time passed and nobody checked into: it can still get its log (VISIT-30). `now` is on the reader's clock. */
export const canAddLog = (v: Pick<VisitDetail, "status" | "scheduledEnd">, now: LocalTime) =>
  v.status === "scheduled" && `${v.scheduledEnd.day}T${v.scheduledEnd.time}` <= `${now.day}T${now.time}`;

/** One line of what was done, for a table: line breaks become spaces. */
export const doneLine = (v: Pick<ApprovalItem, "servicesPerformed">) => v.servicesPerformed?.replace(/\s+/g, " ").trim() || null;
