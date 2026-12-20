import { useEffect, type RefObject } from "react";

/**
 * React resets a <form action> after every answer, a refusal too. A select with a
 * `value` then shows its first option while React still holds the person's choice,
 * and the next save sends the first option. Cancelling the reset keeps every field.
 * Returns the function that stops it. A listener on the form, not onReset: React
 * resets while it commits, when its own events are off.
 */
export function cancelReset(form: EventTarget): () => void {
  const stop = (e: Event) => e.preventDefault();
  form.addEventListener("reset", stop);
  return () => form.removeEventListener("reset", stop);
}

/** PLAT-08: a form that keeps what the person chose and typed when a save is refused. */
export function useKeepFields(form: RefObject<HTMLFormElement | null>): void {
  useEffect(() => (form.current ? cancelReset(form.current) : undefined), [form]);
}
