"use server";

import { redirect } from "next/navigation";
import type { IncidentInput } from "@tendline/contracts";
import type { FormState } from "@/lib/form-state";
import { submit } from "@/lib/submit";

const BASE = "/incidents";
const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();

/** The dialog's fields as the API takes them. */
const fields = (form: FormData): IncidentInput => ({
  occurredOn: text(form, "occurredOn"),
  occurredTime: text(form, "occurredTime"),
  place: text(form, "place"),
  kindId: text(form, "kindId"),
  clientId: text(form, "clientId") || null,
  staffIds: form.getAll("staffIds").map(String).filter(Boolean),
  whatHappened: text(form, "whatHappened"),
  injuries: text(form, "injuries"),
  actionTaken: text(form, "actionTaken"),
});

/** QA-01: a new report. The incident opens once sent. */
export async function reportIncident(prev: FormState, form: FormData): Promise<FormState> {
  const { state, res } = await submit(prev, form, { path: BASE, method: "POST", body: fields(form), refresh: BASE });
  if (state.error || state.warning || !res.ok) return state;
  const { id } = (await res.json()) as { id: string };
  redirect(`${BASE}/${id}`);
}

export async function editIncident(id: string, prev: FormState, form: FormData): Promise<FormState> {
  return (await submit(prev, form, { path: `${BASE}/${encodeURIComponent(id)}`, method: "PATCH", body: fields(form), refresh: BASE })).state;
}

/** QA-02: reviewed, with an optional note. */
export async function reviewIncident(id: string, prev: FormState, form: FormData): Promise<FormState> {
  return (await submit(prev, form, { path: `${BASE}/${encodeURIComponent(id)}/review`, method: "POST", body: { note: text(form, "note") }, refresh: BASE })).state;
}

/** QA-03: a corrective action, as a task for one person. */
export async function addAction(id: string, prev: FormState, form: FormData): Promise<FormState> {
  const body = { what: text(form, "what"), assigneeId: text(form, "assigneeId"), dueOn: text(form, "dueOn") };
  return (await submit(prev, form, { path: `${BASE}/${encodeURIComponent(id)}/actions`, method: "POST", body, refresh: BASE })).state;
}
