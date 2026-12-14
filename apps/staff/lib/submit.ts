// Shared by server actions: send one change to the API and turn the answer
// into the calling form's state. Server-only.
import { revalidatePath } from "next/cache";
import type { ApiError } from "@tendline/contracts";
import { api } from "./api";
import type { FormState } from "./form-state";

/**
 * The form's fields as typed, without Next's internal ($-prefixed) entries. A name
 * sent more than once (ticked boxes) keeps every value, one a line; `picked` reads them.
 */
export const typed = (form: FormData) =>
  Object.fromEntries(
    [...new Set(form.keys())].filter((k) => !k.startsWith("$")).map((k) => [k, form.getAll(k).map(String).join("\n")]),
  );

export const refused = (prev: FormState, form: FormData, error: string): FormState => ({ ...prev, error, values: typed(form), fieldErrors: undefined });

/** A field left wrong: its error shows under it, and what was typed is put back. */
export const fieldRefused = (prev: FormState, form: FormData, fieldErrors: Record<string, string>): FormState => ({ ...prev, error: null, warning: null, values: typed(form), fieldErrors });

/** AUTH-05: the "I understand" box the form shows with a warning was ticked. */
export const acknowledged = (form: FormData) => form.get("acknowledge") === "yes";

/** An API error code that belongs to one field: its words show under that field (PLAT-07). */
export type FieldCodes = Record<string, { field: string; message: string }>;

/**
 * A 400 comes back as the form's error with what was typed, or under one field
 * when its code is in `fields`; a 409 NEEDS_OK as
 * a warning to acknowledge; anything else
 * unexpected throws to the error page. On success the given path is refreshed.
 */
export async function submit(
  prev: FormState,
  form: FormData,
  req: { path: string; method: string; body?: unknown; refresh: string; fields?: FieldCodes },
): Promise<{ state: FormState; res: Response }> {
  const res = await api(req.path, { method: req.method, body: req.body === undefined ? undefined : JSON.stringify(req.body) });
  if (res.status === 400) {
    const { error } = (await res.json()) as ApiError;
    const field = req.fields?.[error.code];
    return { state: field ? fieldRefused(prev, form, { [field.field]: field.message }) : refused(prev, form, error.message), res };
  }
  // TEN-10: support with read-only access sees why the change did not save.
  if (res.status === 403) {
    const body = (await res.clone().json().catch(() => null)) as ApiError | null;
    if (body?.error.code === "SUPPORT_READ_ONLY") return { state: refused(prev, form, body.error.message), res };
  }
  if (res.status === 409) {
    const body = (await res.json()) as ApiError;
    if (body.error.code === "NEEDS_OK") return { state: { ...prev, error: null, warning: body.error.message, values: typed(form), fieldErrors: undefined }, res };
  }
  if (!res.ok) throw new Error(`${req.method} ${req.path} failed with ${res.status}`);
  revalidatePath(req.refresh, "layout");
  return { state: { error: null, values: null, saved: prev.saved + 1, warning: null }, res };
}
