"use server";

import type { TimeOffKindInput } from "@tendline/contracts";
import type { FormState } from "@/lib/form-state";
import { submit } from "@/lib/submit";

const PAGE = "/settings/time-off-kinds";
const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
const body = (form: FormData): TimeOffKindInput => ({
  name: text(form, "name") || null,
  nameEs: text(form, "nameEs") || null,
  paid: form.get("paid") !== "no",
  earningCode: text(form, "earningCode") || null,
  active: form.get("active") !== "off",
});

/** PTO-01: a kind of the agency's own. */
export async function addTimeOffKind(prev: FormState, form: FormData): Promise<FormState> {
  return (await submit(prev, form, { path: PAGE, method: "POST", body: body(form), refresh: PAGE })).state;
}

/** PTO-01: rename a kind, change how it is paid, or switch it off or on. */
export async function updateTimeOffKind(id: string, prev: FormState, form: FormData): Promise<FormState> {
  return (await submit(prev, form, { path: `${PAGE}/${encodeURIComponent(id)}`, method: "PATCH", body: body(form), refresh: PAGE })).state;
}
