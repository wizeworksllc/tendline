// Words for client screens (CLIENT-01, AUTH-01), in the reader's language (NAV-12).
import type { Authorization, ClientStatus } from "@tendline/contracts";
import { staffWords, type Lang } from "@tendline/i18n";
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
export function authState(a: Pick<Authorization, "status" | "endDate"> & { startDate?: string }, today: string, lang: Lang): { text: string; tone: Tone } {
  const w = staffWords(lang).shared.authorization;
  const left = daysUntil(a.endDate, today);
  if (a.status === "ended" || left < 0) return { text: w.ended, tone: "muted" };
  if (a.startDate && daysUntil(a.startDate, today) > 0) return { text: w.notStarted, tone: "ok" };
  if (a.status === "renewal_requested") return { text: w.renewalRequested, tone: left <= 30 ? "warning" : "ok" };
  if (left <= 30) return { text: left === 0 ? w.endsToday : w.endsIn(left), tone: "warning" };
  return { text: w.inEffect, tone: "ok" };
}

/** "A.S.": how a review queue names a client, as in the design (APPR-02). */
export const clientInitials = (c: { firstName: string; lastName: string }) => `${c.firstName.charAt(0)}.${c.lastName.charAt(0)}.`;
