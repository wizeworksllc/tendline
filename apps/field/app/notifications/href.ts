import type { Notification, NotificationKind } from "@tendline/contracts";

/** Kinds whose address is the same in this app, while the record is still on file. */
// slop-ok: which kinds open here, as ICON says which icon; the kinds are in contracts
const SAME: readonly NotificationKind[] = ["content_reminder", "content_published", "task_assigned", "task_overdue", "task_moved", "question_answered", "incident_reviewed"];
/** Kinds about the person themselves: no record to name, and a place of their own here. */
// slop-ok: as above
const OWN: readonly NotificationKind[] = ["message_received", "time_sent_back", "time_off_approved", "time_off_declined"];

/** True for a notice that names no record on purpose, so nothing is missing from it. */
export const isOwn = (n: Pick<Notification, "kind">) => OWN.includes(n.kind);

/**
 * Where a notice opens in the consultant app: a visit sent back opens its
 * note; a news item, a task, an answered question and a reviewed incident open
 * themselves; a message opens its conversation (MSG-02); time sent back and
 * time off open their pages; a course opens in this app's own Training (LMS-10). Other notices are the office's to act on, so
 * they only inform (null).
 */
export function fieldHref(n: Notification): string | null {
  if (isOwn(n)) return n.href;
  if (!n.subject) return null;
  if (n.kind === "visit_sent_back") return `${n.href}/service-log`;
  if (n.kind === "course_given") return n.href.replace(/^\/my-training/, "/training");
  return SAME.includes(n.kind) ? n.href : null;
}
