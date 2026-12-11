// VISIT-06: send an action now, or keep it on the phone when there is no signal.
import type { SyncKind } from "@tendline/contracts";
import { isOffline, queue, type OutboxLabel } from "./outbox";

export type Sent<T> = { queued: false; result: T } | { queued: true };

/**
 * Run the online request. With no connection, or when the request never
 * reached the server, keep the same request in the outbox instead. A refusal
 * from the server is a result, not a reason to queue.
 */
export async function sendOrQueue<T>(online: () => Promise<T>, kind: SyncKind, visitId: string, body: object, label: OutboxLabel): Promise<Sent<T>> {
  if (!isOffline()) {
    try {
      return { queued: false, result: await online() };
    } catch (e) {
      if (!isOffline(e)) throw e;
    }
  }
  await queue(kind, visitId, body, label);
  return { queued: true };
}

/** Open the outbox with a full page load: it is the one screen the phone keeps for when there is no signal. */
export function openOutbox(): void {
  window.location.assign("/outbox");
}
