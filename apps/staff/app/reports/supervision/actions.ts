"use server";

import type { FormState } from "@/lib/form-state";
import { api } from "@/lib/api";
import { submit } from "@/lib/submit";
import { revalidatePath } from "next/cache";

/** The supervision as typed. Minutes go as a typed number; the API says what is wrong. */
const supervisionOf = (form: FormData) => {
  const minutes = String(form.get("minutes") ?? "").trim();
  const supervisorId = String(form.get("supervisorId") ?? "");
  return {
    ...(supervisorId ? { supervisorId } : {}),
    staffIds: form.getAll("staffIds").map(String).filter(Boolean),
    day: form.get("day"),
    minutes: minutes === "" ? null : Number(minutes),
    kind: form.get("kind"),
    mode: form.get("mode"),
    clientId: String(form.get("clientId") ?? "") || null,
    notes: String(form.get("notes") ?? "").trim() || null,
  };
};

const REFRESH = "/reports/supervision";

/** SUP-01: log a supervision. */
export async function logSupervision(prev: FormState, form: FormData): Promise<FormState> {
  return (await submit(prev, form, { path: "/supervision", method: "POST", body: supervisionOf(form), refresh: REFRESH })).state;
}

/** SUP-01: change one. */
export async function changeSupervision(id: string, prev: FormState, form: FormData): Promise<FormState> {
  return (await submit(prev, form, { path: `/supervision/${encodeURIComponent(id)}`, method: "PATCH", body: supervisionOf(form), refresh: REFRESH })).state;
}

/** SUP-01: remove one logged by mistake. Returns why it was refused, or null. */
export async function removeSupervision(id: string): Promise<string | null> {
  const res = await api(`/supervision/${encodeURIComponent(id)}`, { method: "DELETE" });
  if (res.status === 403 || res.status === 404) return ((await res.json()) as { error: { message: string } }).error.message;
  if (!res.ok) throw new Error(`DELETE /supervision/:id failed with ${res.status}`);
  revalidatePath(REFRESH);
  return null;
}
