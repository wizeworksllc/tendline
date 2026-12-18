"use server";

// STAFF-05, STAFF-06: changes to a staff member's documents and onboarding and
// offboarding lists, and to the agency's steps.
import { revalidatePath } from "next/cache";
import type { ApiError, Impact, ImpactLine } from "@tendline/contracts";
import { api } from "@/lib/api";
import type { FormState } from "@/lib/form-state";
import { submit } from "@/lib/submit";

const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
const doc = (id: string) => `/staff-documents/${encodeURIComponent(id)}`;
const step = (id: string) => `/settings/checklists/${encodeURIComponent(id)}`;

export interface ImpactResult {
  lines: ImpactLine[] | null;
  error: string | null;
}

/** Sends a change with no form; returns why it was refused, or null. */
async function act(path: string, body?: unknown): Promise<string | null> {
  const res = await api(path, { method: "POST", body: body === undefined ? undefined : JSON.stringify(body) });
  if (res.status === 400 || res.status === 404) return ((await res.json()) as ApiError).error.message;
  if (!res.ok) throw new Error(`POST ${path.replace(/[0-9a-f-]{36}/g, ":id")} failed with ${res.status}`);
  revalidatePath("/", "layout");
  return null;
}

/** STAFF-05: rename a file, change its kind or its expiry. The file itself never changes. */
export async function saveStaffDocument(documentId: string, prev: FormState, form: FormData): Promise<FormState> {
  const body = { title: text(form, "title"), kind: text(form, "kind"), expiresOn: text(form, "expiresOn") || null };
  return (await submit(prev, form, { path: doc(documentId), method: "PATCH", body, refresh: "/" })).state;
}

export async function staffDocumentImpact(documentId: string): Promise<ImpactResult> {
  const res = await api(`${doc(documentId)}/impact`);
  if (res.status === 404) return { lines: null, error: ((await res.json()) as ApiError).error.message };
  if (!res.ok) throw new Error(`GET /staff-documents/:id/impact failed with ${res.status}`);
  return { lines: ((await res.json()) as Impact).lines, error: null };
}

export async function archiveStaffDocument(documentId: string): Promise<string | null> {
  return act(`${doc(documentId)}/archive`);
}

/** STAFF-06: tick a step, or take the tick back. */
export async function tickStep(itemId: string, done: boolean): Promise<string | null> {
  return act(`/checklist-items/${encodeURIComponent(itemId)}/tick`, { done });
}

/** STAFF-06: give someone the agency's steps they do not have yet. */
export async function giveList(staffId: string, list: string): Promise<string | null> {
  return act(`/staff/${encodeURIComponent(staffId)}/checklists/${encodeURIComponent(list)}`);
}

/** STAFF-06: a new step at the end of a list, or a changed one. */
export async function saveStep(list: string, stepId: string | null, prev: FormState, form: FormData): Promise<FormState> {
  const body = { list, title: text(form, "title"), who: text(form, "who") };
  const req = stepId ? { path: step(stepId), method: "PUT" } : { path: "/settings/checklists", method: "POST" };
  return (await submit(prev, form, { ...req, body, refresh: "/settings/onboarding" })).state;
}

export async function moveStep(stepId: string, by: -1 | 1): Promise<string | null> {
  return act(`${step(stepId)}/move`, { by });
}

export async function archiveStep(stepId: string): Promise<string | null> {
  return act(`${step(stepId)}/archive`);
}
