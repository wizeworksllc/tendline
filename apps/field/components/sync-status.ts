import type { FieldFormat, FieldWords } from "@tendline/i18n";
import type { SyncStatus } from "@tendline/ui/sync-card";
import type { OutboxEntry } from "@/lib/outbox";

// VISIT-11 (D-66): how sending stands on this device, as the sync card says it.
// Counts and times only, never a client.

/** What the card is made from: the outbox once read, the signal and the two times. */
export interface SyncFacts {
  entries: Pick<OutboxEntry, "refused">[];
  online: boolean;
  lastSent: number | null;
  offlineSince: number | null;
}

/** The clock time today, else the short day and the time, on this device's clock. */
export const at = (when: string | number, f: FieldFormat) => {
  const d = new Date(when);
  const hhmm = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const same = d.toDateString() === new Date().toDateString();
  return same ? f.clock(hhmm) : `${f.shortDay(day)}, ${f.clock(hhmm)}`;
};

const lowerFirst = (s: string) => s.charAt(0).toLocaleLowerCase() + s.slice(1);

/**
 * The card for the sync state. Refused first (someone must act), then no
 * signal, then waiting, then all sent. The line's parts join with " · " on
 * screen and with commas in the icon's accessible name.
 */
export function syncStatus(s: SyncFacts, w: FieldWords["outbox"]["sync"], f: FieldFormat): SyncStatus {
  const count = s.entries.length;
  const refused = s.entries.filter((e) => e.refused !== null).length;
  const card = (state: SyncStatus["state"], title: string, parts: string[]): SyncStatus => ({
    state,
    title,
    line: parts.join(" · "),
    label: [title, ...parts.map(lowerFirst)].join(", "),
    count,
    href: "/outbox",
  });
  if (refused) return card("refused", w.refused(refused), [w.refusedText]);
  if (!s.online) {
    const parts = [s.offlineSince !== null && w.since(at(s.offlineSince, f)), count > 0 && w.saved(count)].filter((p): p is string => Boolean(p));
    return card("offline", w.offline, parts.length ? parts : [w.nothingWaiting]);
  }
  if (count) return card("waiting", w.waiting(count), [w.waitingText(count)]);
  return card("sent", w.sent, [s.lastSent !== null ? w.lastSent(at(s.lastSent, f)) : w.nothingWaiting]);
}
