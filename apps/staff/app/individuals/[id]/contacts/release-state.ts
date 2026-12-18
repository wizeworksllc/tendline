import { LEGAL_REPRESENTATIVES, type ClientContact } from "@tendline/contracts";
import type { StaffFormat, StaffWords } from "@tendline/i18n";
import type { Tone } from "@/components/state-label";

/** Days before a release ends when it shows as ending soon. */
const SOON_DAYS = 30;

/**
 * Whether the agency may share with a contact: they speak for the client, or a release covers today.
 * D-62: the badge is one or two words; the date, when there is one, is small text beside it.
 */
export function releaseState(
  k: Pick<ClientContact, "relationship" | "releaseExpiresOn">,
  today: string,
  w: StaffWords["clients"]["contacts"],
  f: Pick<StaffFormat, "dateShort">,
): { text: string; detail: string | null; tone: Tone } {
  if (LEGAL_REPRESENTATIVES.includes(k.relationship)) return { text: w.speaksFor, detail: null, tone: "ok" };
  if (!k.releaseExpiresOn) return { text: w.noRelease, detail: null, tone: "warning" };
  if (k.releaseExpiresOn < today) return { text: w.releaseEnded, detail: w.ended(f.dateShort(k.releaseExpiresOn)), tone: "error" };
  const days = Math.round((Date.parse(`${k.releaseExpiresOn}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
  return { text: w.released, detail: w.until(f.dateShort(k.releaseExpiresOn)), tone: days <= SOON_DAYS ? "warning" : "ok" };
}
