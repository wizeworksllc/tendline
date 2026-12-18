"use server";

import type { TimeKindInput } from "@tendline/contracts";
import type { FormState } from "@/lib/form-state";
import { submit } from "@/lib/submit";

const PAGE = "/settings/time-kinds";
const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
const body = (form: FormData): TimeKindInput => ({
  name: text(form, "name") || null,
  nameEs: text(form, "nameEs") || null,
  earningCode: text(form, "earningCode"),
  active: form.get("active") !== "off",
});

/** TIME-01: a kind of the agency's own. */
export async function addTimeKind(prev: FormState, form: FormData): Promise<FormState> {
  return (await submit(prev, form, { path: PAGE, method: "POST", body: body(form), refresh: PAGE })).state;
}

/** TIME-01: rename a kind, change its earning code, or switch it off or on. */
export async function updateTimeKind(id: string, prev: FormState, form: FormData): Promise<FormState> {
  return (await submit(prev, form, { path: `${PAGE}/${encodeURIComponent(id)}`, method: "PATCH", body: body(form), refresh: PAGE })).state;
}
