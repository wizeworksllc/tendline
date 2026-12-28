import type { VisitStage, VisitSummary } from "@tendline/contracts";

/** D-168: one answer for every screen. A visit checked out with no log sent is not in progress any more: its log is to write. */
export function visitStage(v: Pick<VisitSummary, "status" | "late"> & { checkOut: unknown }): VisitStage {
  switch (v.status) {
    case "scheduled":
      return v.late ? "late" : "booked";
    case "in_progress":
      return v.checkOut ? "log" : "now";
    case "submitted":
      return "review";
    case "locked":
      return "billed";
    default:
      return v.status;
  }
}
