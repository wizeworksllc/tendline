import type { Notification } from "@tendline/contracts";

/**
 * Where a notice opens in the consultant app: a visit sent back opens its
 * note, a news item opens the item. Other notices are the office's to act on,
 * so they only inform (null).
 */
export const fieldHref = (n: Notification): string | null =>
  n.kind === "visit_sent_back" && n.subject ? `${n.href}/note` : (n.kind === "content_reminder" || n.kind === "content_published") && n.subject ? n.href : null;
