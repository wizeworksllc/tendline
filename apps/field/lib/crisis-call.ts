// CRISIS-02: ending a crisis call from the phone. What was typed is kept on
// the device, encrypted, every 2 seconds (outbox.ts keepDraft), so ending the
// call with no signal loses nothing: the call is sent when there is one.
import { isOffline } from "./outbox";

/** The draft of the call about this client, one per client on a device. */
export const crisisDraftId = (clientId: string) => `crisis:${clientId}`;

/** What "End call" did: sent, with the server's answer, or not sent because there is no connection. */
export type Ended<T> = { sent: true; result: T } | { sent: false };

/**
 * Run the save. With no connection, or when the request never reached the
 * server, nothing is sent and the draft stays on the device. A refusal from
 * the server is an answer, not a lost connection.
 */
export async function endCall<T>(save: () => Promise<T>, online: boolean): Promise<Ended<T>> {
  if (!online) return { sent: false };
  try {
    return { sent: true, result: await save() };
  } catch (e) {
    if (!isOffline(e)) throw e;
    return { sent: false };
  }
}
