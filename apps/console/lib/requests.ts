// How an operator request reads (TEN-06, TEN-10): its state as words and a
// tone, and what approving it changes. The effects are fixed by the API's
// rules, so they are written once here rather than asked for.
import type { ConsequenceLine } from "@tendline/ui/consequence-dialog";
import type { BreakGlassPage, OperatorRequest, OperatorRequestState } from "@tendline/contracts";
import { consoleWords } from "@tendline/i18n";
import type { Tone } from "@/components/state-label";

const TONE: Record<OperatorRequestState, Tone> = { waiting: "waiting", approved: "ok", running: "warning", declined: "muted", withdrawn: "muted", expired: "muted", ended: "muted" };

export const requestState = (r: Pick<OperatorRequest, "state">) => ({ text: consoleWords.requestState[r.state], tone: TONE[r.state] });

/** What approving changes, ending with what does not (components.md: ConsequenceDialog). */
export function approveLines(r: OperatorRequest): ConsequenceLine[] {
  const name = r.tenant.name;
  if (r.kind === "suspend") {
    return [
      { tone: "main", result: "Everyone is signed out", detail: `Staff, consultants and portal contacts at ${name} can't sign in until it is resumed.` },
      { tone: "main", result: "Scheduled work stops", detail: "No digests, reminders or exports run for the agency." },
      { tone: "none", result: "Nothing is deleted", detail: "Every record is kept. Resuming needs a second operator too." },
    ];
  }
  if (r.kind === "resume") {
    return [
      { tone: "main", result: "Sign-in opens again", detail: `Everyone at ${name} can sign in as before.` },
      { tone: "none", result: "Nothing else changes", detail: "Records, settings and addresses are as they were." },
    ];
  }
  return [
    { tone: "main", result: `${r.requestedBy.name} gets ${consoleWords.access[r.access ?? "read"].toLowerCase()} access`, detail: `To ${name}, for ${r.hours} hour${r.hours === 1 ? "" : "s"} from now. It ends by itself.` },
    { tone: "main", result: "The agency's Owners are told by email", detail: "With the reason and the ticket. It is written in the agency's audit log." },
    { tone: "none", result: "Nothing else changes", detail: "The agency's records and settings stay as they are." },
  ];
}

/**
 * TEN-10: what is open on Break-glass: requests waiting for a second operator
 * (suspend and resume too) and support access running now. The sidebar's badge
 * and the Tenants page's count both read this, so they always agree.
 */
export function openRequests(page: Pick<BreakGlassPage, "open">) {
  const waiting = page.open.filter((r) => r.state === "waiting").length;
  const running = page.open.filter((r) => r.state === "running").length;
  return { waiting, running, total: waiting + running };
}

/** TEN-10: the Break-glass form's agency starts unchosen; sent that way, this is the field's error. */
export const missingAgency = (value: string): string | null => (value ? null : consoleWords.breakGlass.agencyMissing);

/** TEN-10: the reason is checked in the page, so the form shows its own error and not the browser's bubble. */
export const shortReason = (value: string, min: number): string | null =>
  value.trim().length >= min ? null : consoleWords.breakGlass.reasonShort(min);

/** The line under the Tenants page's count: which of them are open. */
export function openRequestsLine({ waiting, running }: { waiting: number; running: number }): string {
  const w = consoleWords.openRequests;
  if (waiting && running) return w.both(waiting, running);
  if (waiting) return w.waiting(waiting);
  if (running) return w.running(running);
  return w.none;
}
