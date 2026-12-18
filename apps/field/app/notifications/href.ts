import type { Notification } from "@tendline/contracts";

/**
 * Where a notice opens in the consultant app: a visit sent back opens its
 * note, a news item opens the item, a task opens the task (TASK-01, TASK-03), an answered question opens it (CONTENT-10), a reviewed incident opens it (QA-02), a message opens its conversation (MSG-02). Other notices are the office's to act on,
 * so they only inform (null).
 */
export const fieldHref = (n: Notification): string | null =>
  n.kind === "message_received" ? n.href : n.kind === "visit_sent_back" && n.subject ? `${n.href}/note` : (n.kind === "content_reminder" || n.kind === "content_published" || n.kind === "task_assigned" || n.kind === "task_overdue" || n.kind === "question_answered" || n.kind === "incident_reviewed") && n.subject ? n.href : null;
