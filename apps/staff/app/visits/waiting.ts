import type { ApprovalEntry, ApprovalView, LocalTime, VisitStatus } from "@tendline/contracts";
import { daysUntil } from "@/lib/format";

/**
 * APPR-02: the day a visit started waiting for review. A visit sent back or
 * reopened waits from that decision; any other from its check-out (or its
 * scheduled end, when it was never checked out).
 */
export function waitingSince(v: { checkOut: LocalTime | null; scheduledEnd: LocalTime }, last: Pick<ApprovalEntry, "decision" | "at"> | null | undefined): string {
  if (last && (last.decision === "sent_back" || last.decision === "reopened")) return last.at.day;
  return (v.checkOut ?? v.scheduledEnd).day;
}

/** D-139: which queue a visit from All stands in, so its panel offers what that queue does; `all` when nothing is left to decide. */
export function queueOf(status: VisitStatus, last: Pick<ApprovalEntry, "decision"> | null | undefined): ApprovalView {
  if (status === "submitted") return "review";
  if (status === "sent_back") return "sent_back";
  if (status === "in_progress" || status === "scheduled") return "todo";
  return status === "approved" && last?.decision === "auto_approved" ? "auto" : "all";
}

/** Whole days from the day it started waiting to today on the reader's clock; never below 0. */
export const daysWaiting = (since: string, today: string) => Math.max(0, -daysUntil(since, today));
