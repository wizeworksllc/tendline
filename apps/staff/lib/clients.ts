// Words for client screens (CLIENT-01, AUTH-01).
import type { Authorization, ClientStatus } from "@tendline/contracts";
import type { Tone } from "@/components/state-label";
import { daysUntil } from "./format";

/** The badge colour for each client status. */
export const STATUS_COLOR: Record<ClientStatus, "primary" | "warning" | undefined> = {
  active: "primary",
  on_hold: "warning",
  discharged: undefined,
};

export const fullName = (c: { firstName: string; lastName: string }) => `${c.firstName} ${c.lastName}`;

/** Sorting name for tables: "Alvarado, Isaiah". */
export const listName = (c: { firstName: string; lastName: string }) => `${c.lastName}, ${c.firstName}`;

/** What an authorization's status means today, in words, with a tone for its icon. */
export function authState(a: Pick<Authorization, "status" | "endDate"> & { startDate?: string }, today: string): { text: string; tone: Tone } {
  const left = daysUntil(a.endDate, today);
  if (a.status === "ended" || left < 0) return { text: "Ended", tone: "muted" };
  if (a.startDate && daysUntil(a.startDate, today) > 0) return { text: "Not started", tone: "ok" };
  if (a.status === "renewal_requested") return { text: "Renewal requested", tone: left <= 30 ? "warning" : "ok" };
  if (left <= 30) return { text: left === 0 ? "Ends today" : `Ends in ${left} day${left === 1 ? "" : "s"}`, tone: "warning" };
  return { text: "In effect", tone: "ok" };
}

/** "A.S.": how a review queue names a client, as in the design (APPR-02). */
export const clientInitials = (c: { firstName: string; lastName: string }) => `${c.firstName.charAt(0)}.${c.lastName.charAt(0)}.`;
