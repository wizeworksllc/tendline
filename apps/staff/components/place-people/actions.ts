"use server";

// VISIT-18 (D-91): the Owner or Operations assigns a person to a Regional
// Center or community partner, and ends it.
import { revalidatePath } from "next/cache";
import type { ApiError, PlaceKind } from "@tendline/contracts";
import { api } from "@/lib/api";
import type { FormState } from "@/lib/form-state";
import { submit } from "@/lib/submit";

export async function assignToPlace(place: { kind: PlaceKind; id: string; path: string }, prev: FormState, form: FormData): Promise<FormState> {
  const body = { kind: place.kind, placeId: place.id, staffId: String(form.get("staffId") ?? "") };
  return (await submit(prev, form, { path: "/place-assignments", method: "POST", body, refresh: place.path })).state;
}

/** Returns why it was refused, or null once ended. */
export async function endAtPlace(id: string, path: string): Promise<string | null> {
  const res = await api(`/place-assignments/${encodeURIComponent(id)}/end`, { method: "POST" });
  if (res.status === 400 || res.status === 404) return ((await res.json()) as ApiError).error.message;
  if (!res.ok) throw new Error(`POST /place-assignments/:id/end failed with ${res.status}`);
  revalidatePath(path);
  return null;
}
