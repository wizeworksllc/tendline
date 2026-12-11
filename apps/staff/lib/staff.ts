// Words for staff screens (STAFF-01, STAFF-02, STAFF-03).
import type { CredentialState, CredentialSummary, Language, StaffRole } from "@tendline/contracts";
import type { Tone } from "@/components/state-label";
import { words } from "./words";

export const roleList = (roles: StaffRole[]) => roles.map((r) => words.staffRole[r]).join(", ");

export const languageList = (codes: Language[]) => codes.map((c) => words.language[c]).join(", ");

const inDays = (n: number) => (n === 0 ? "today" : n === 1 ? "tomorrow" : `in ${n} days`);
const agoDays = (n: number) => (n === 1 ? "yesterday" : `${n} days ago`);

/** One credential's state in words. */
export function credentialState(state: CredentialState, days: number | null): { text: string; tone: Tone } {
  if (state === "missing") return { text: "Not on file", tone: "error" };
  if (state === "expired") return { text: days === null ? "Expired" : `Expired ${agoDays(-days)}`, tone: "error" };
  if (state === "expiring") return { text: days === null ? "Expires soon" : `Expires ${inDays(days)}`, tone: "warning" };
  return { text: "Current", tone: "ok" };
}

/** A person's worst required credential, for list rows: "Safety-Care expires in 15 days". */
export function credentialLine(c: CredentialSummary): { text: string; tone: Tone; more: number } {
  if (c.state === "current") return { text: "All current", tone: "ok", more: 0 };
  const name = c.typeName ?? "A credential";
  const more = c.problems - 1;
  if (c.state === "missing") return { text: `${name} not on file`, tone: "error", more };
  const { text, tone } = credentialState(c.state, c.days);
  return { text: `${name} ${text.toLowerCase()}`, tone, more };
}

