// Words for staff screens (STAFF-01, STAFF-02, STAFF-03), in the reader's language (NAV-12).
import type { CredentialState, CredentialSummary, Language, StaffRole } from "@tendline/contracts";
import { staffWords, terms, type Lang } from "@tendline/i18n";
import type { Tone } from "@/components/state-label";

export const roleList = (roles: readonly StaffRole[], lang: Lang) => roles.map((r) => terms(lang).staffRole[r]).join(", ");

export const languageList = (codes: Language[], lang: Lang) => codes.map((c) => terms(lang).language[c]).join(", ");

/** One credential's state in words. */
export function credentialState(state: CredentialState, days: number | null, lang: Lang): { text: string; tone: Tone } {
  const w = staffWords(lang).shared.credential;
  if (state === "missing") return { text: w.notOnFile, tone: "error" };
  if (state === "expired") return { text: days === null ? w.expired : w.expiredAgo(-days), tone: "error" };
  if (state === "expiring") return { text: days === null ? w.expiresSoon : w.expiresIn(days), tone: "warning" };
  return { text: w.current, tone: "ok" };
}

/** A person's worst required credential, for list rows: "Safety-Care expires in 15 days". */
export function credentialLine(c: CredentialSummary, lang: Lang): { text: string; tone: Tone; more: number } {
  const w = staffWords(lang).shared.credential;
  if (c.state === "current") return { text: w.allCurrent, tone: "ok", more: 0 };
  const name = c.typeName ?? w.someCredential;
  const more = c.problems - 1;
  if (c.state === "missing") return { text: w.nameNotOnFile(name), tone: "error", more };
  const { text, tone } = credentialState(c.state, c.days, lang);
  return { text: w.named(name, text), tone, more };
}
