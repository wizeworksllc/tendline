// VISIT-03 PLAT-08: a button that sends must always come back. A server action
// can fail in ways the page cannot see: no answer on a weak signal, or a release
// reached the server while the page was open (REL-02), when Next may never
// settle the call. A button must never stay on "Checking out…" for good.
import { guardAppUpdated, isAppUpdated } from "@tendline/ui/app-updated";

/** How long a send may take before the button gives up waiting for it. */
export const SEND_DEADLINE_MS = 20_000;

/** The server did not answer in time. The request may still have reached it. */
export class NoAnswer extends Error {
  override name = "NoAnswer";
  constructor() {
    super("No answer from the server in time");
  }
}

/** The promise, or NoAnswer once `ms` pass first. */
export function withDeadline<T>(p: Promise<T>, ms: number = SEND_DEADLINE_MS): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new NoAnswer()), ms);
    p.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e: unknown) => {
        clearTimeout(timer);
        reject(e);
      },
    );
  });
}

/**
 * Why a send that threw failed. "unknown": the server did not answer, or the
 * page is older than the server; the request may or may not have arrived.
 * "error": the server answered with an error.
 */
export function failureOf(e: unknown): "unknown" | "error" {
  return e instanceof NoAnswer || isAppUpdated(e) ? "unknown" : "error";
}

/**
 * What to say under a button whose send threw: a release needs a reload; anything else, press again.
 * After a release it also opens "The app was updated" with its Reload button (page review P07).
 */
export function failedWords(e: unknown, w: { failed: string; updated: string }): string {
  return guardAppUpdated(e) ? w.updated : w.failed;
}
