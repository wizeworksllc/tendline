// Shared by server actions: send one change to the API and turn the answer
// into the calling form's state. Server-only.
import { revalidatePath } from "next/cache";
import type { ApiError } from "@tendline/contracts";
import { api } from "./api";
import type { FormState } from "./form-state";

/** The form's fields as typed, without Next's internal ($-prefixed) entries. */
export const typed = (form: FormData) =>
  Object.fromEntries([...new Set(form.keys())].filter((k) => !k.startsWith("$")).map((k) => [k, form.getAll(k).map(String).join("\n")]));

export const refused = (prev: FormState, form: FormData, error: string): FormState => ({ ...prev, error, values: typed(form) });

/** The API's own words for a refusal: a rule broken (400), a role missing (403), a record gone (404), too many tries (429), or an email that did not go (503). */
const SAYS = new Set([400, 403, 404, 409, 429, 503]);

/**
 * Sends one change. A refusal comes back as the form's error with what was
 * typed; anything else unexpected throws to the error page. On success every
 * page is refreshed, so counts in the sidebar follow.
 */
export async function submit(prev: FormState, form: FormData, req: { path: string; method: string; body?: unknown }): Promise<{ state: FormState; res: Response }> {
  const res = await api(req.path, { method: req.method, body: req.body === undefined ? undefined : JSON.stringify(req.body) });
  if (SAYS.has(res.status)) return { state: refused(prev, form, ((await res.json()) as ApiError).error.message), res };
  if (!res.ok) throw new Error(`${req.method} ${req.path} failed with ${res.status}`);
  revalidatePath("/", "layout");
  return { state: { error: null, values: null, saved: prev.saved + 1 }, res };
}

/** The same for a button with no form: the refusal's words, or null when it worked. */
export async function act(path: string, method = "POST", body?: unknown): Promise<string | null> {
  const res = await api(path, { method, body: body === undefined ? undefined : JSON.stringify(body) });
  if (SAYS.has(res.status)) return ((await res.json()) as ApiError).error.message;
  if (!res.ok) throw new Error(`${method} ${path} failed with ${res.status}`);
  revalidatePath("/", "layout");
  return null;
}
