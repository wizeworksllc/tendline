// VISIT-06: send an action now, or keep it on the phone when there is no signal.
import type { SyncKind } from "@tendline/contracts";
import { isOffline, queue, type OutboxLabel } from "./outbox";
import { failureOf, withDeadline } from "./settle";

/**
 * `result` is the server's answer. `result: null`: the send failed with an
 * error from the server and nothing was kept, so the button says so and can be
 * pressed again.
 */
export type Sent<T> = { queued: false; result: T } | { queued: false; result: null } | { queued: true };

/**
 * Run the online request. With no connection, or when it is not known whether
 * the request arrived (no answer in time, or a release reached the server while
 * the page was open), keep the same request in the outbox instead: the outbox
 * sends through /sync, which a release does not break, and the server takes a
 * repeat of the same request as the same request. A refusal from the server is a
 * result, not a reason to queue. The promise always settles.
 */
export async function sendOrQueue<T>(online: () => Promise<T>, kind: SyncKind, visitId: string, body: object, label: OutboxLabel): Promise<Sent<T>> {
  if (!isOffline()) {
    try {
      return { queued: false, result: await withDeadline(online()) };
    } catch (e) {
      if (!isOffline(e) && failureOf(e) === "error") return { queued: false, result: null };
    }
  }
  try {
    await queue(kind, visitId, body, label);
  } catch {
    // Storage turned off or full: nothing is kept, so the button says so and can be pressed again.
    return { queued: false, result: null };
  }
  return { queued: true };
}

/** Open the outbox with a full page load: it is the one screen the phone keeps for when there is no signal. */
export function openOutbox(): void {
  window.location.assign("/outbox");
}
