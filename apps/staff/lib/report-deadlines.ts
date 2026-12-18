// RPT-02, RPT-04: how a due report shows, as a badge (D-62) and a link.
import type { ReportDue } from "@tendline/contracts";
import type { Tone } from "@/components/state-label";

const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

/** How close a report not yet written must be before its badge asks for action: the second notice (D-69). */
const SOON_DAYS = 30;

/** Late blocks; due within 30 days and not started asks for action; being written is on its way. */
export function dueTone(d: ReportDue, today: string): Tone {
  switch (d.state) {
    case "late":
      return "error";
    case "met_late":
      return "warning";
    case "met":
      return "ok";
    case "in_progress":
      return "waiting";
    case "not_started":
      return daysBetween(today, d.dueOn) <= SOON_DAYS ? "warning" : "muted";
  }
}

/** Where a due report is worked on: the plan being written, else the client's plans. */
export const dueHref = (d: ReportDue) => (d.planId ? `/plans/${d.planId}` : `/individuals/${d.client.id}/plans`);
