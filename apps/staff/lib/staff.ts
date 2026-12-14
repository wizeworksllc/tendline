// Words for staff screens (STAFF-01, STAFF-02, STAFF-03), in the reader's language (NAV-12).
import type { CredentialState, CredentialSummary, Language, StaffRole } from "@tendline/contracts";
import { staffWords, terms, type Lang } from "@tendline/i18n";
import type { Tone } from "@/components/state-label";

export const roleList = (roles: readonly StaffRole[], lang: Lang) => roles.map((r) => terms(lang).staffRole[r]).join(", ");

export const languageList = (codes: Language[], lang: Lang) => codes.map((c) => terms(lang).language[c]).join(", ");

/** D-62: one credential's state as a one-word badge ("Expiring", "Expired", "Missing", "Current"). */
export function credentialState(state: CredentialState, lang: Lang): { text: string; tone: Tone } {
  const w = staffWords(lang).shared.credential;
  if (state === "missing") return { text: w.notOnFile, tone: "error" };
  if (state === "expired") return { text: w.expired, tone: "error" };
  if (state === "expiring") return { text: w.expiring, tone: "warning" };
  return { text: w.current, tone: "ok" };
}

/** When an expired or expiring credential ends, beside its badge: "in 11 days", "16 days ago". Null when there is no date. */
export function credentialWhen(state: CredentialState, days: number | null, lang: Lang): string | null {
  const w = staffWords(lang).shared.credential;
  if (days === null) return null;
  if (state === "expired") return w.ago(-days);
  if (state === "expiring") return w.inDays(days);
  return null;
}

/**
 * A person's worst required credential, for list rows. D-62: the badge is one
 * word ("Expiring"); the credential's name and when read on the line under it.
 */
export function credentialLine(c: CredentialSummary, lang: Lang): { text: string; tone: Tone; name: string | null; when: string | null; more: number } {
  const w = staffWords(lang).shared.credential;
  if (c.state === "current") return { text: w.allCurrent, tone: "ok", name: null, when: null, more: 0 };
  const { text, tone } = credentialState(c.state, lang);
  return { text, tone, name: c.typeName ?? w.someCredential, when: credentialWhen(c.state, c.days, lang), more: c.problems - 1 };
}
