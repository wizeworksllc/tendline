"use server";

import { revalidatePath } from "next/cache";
import { api } from "@/lib/api";
import type { FormState } from "@/lib/form-state";
import { submit } from "@/lib/submit";

const PAGE = "/settings/incident-kinds";
const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();

/** QA-01: a new kind, or a new name for one the agency added. */
export async function saveKind(id: string | null, prev: FormState, form: FormData): Promise<FormState> {
  const body = { nameEn: text(form, "nameEn"), nameEs: text(form, "nameEs") || null };
  const path = id ? `${PAGE}/${encodeURIComponent(id)}` : PAGE;
  return (await submit(prev, form, { path, method: id ? "PATCH" : "POST", body, refresh: PAGE })).state;
}

export async function toggleKind(id: string, active: boolean): Promise<void> {
  const res = await api(`${PAGE}/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify({ active }) });
  if (!res.ok) throw new Error(`PATCH /settings/incident-kinds/:id failed with ${res.status}`);
  revalidatePath(PAGE);
}
