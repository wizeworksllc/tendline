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

/** Where Cancel goes: the page the form was opened on. */
export function addLogBack(s: AddLogStart): string {
  if (s.visit) return `/visits/${s.visit}`;
  if (s.client) return `/individuals/${s.client}`;
  if (s.center) return `/regional-centers/${s.center}`;
  return s.facility ? `/community-partners/${s.facility}` : LOGS;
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
