"use server";

import { revalidatePath } from "next/cache";
import type { ApiError } from "@tendline/contracts";
import { api } from "@/lib/api";

/** WEB-16: mark a message done, or put it back with the waiting ones. Returns why it was refused, or null. */
export async function setMessageDone(id: string, done: boolean): Promise<string | null> {
  const res = await api(`/website-messages/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify({ done }) });
  if (res.status === 400 || res.status === 404) return ((await res.json()) as ApiError).error.message;
  if (!res.ok) throw new Error(`PATCH /website-messages/:id failed with ${res.status}`);
  // The sidebar count changes too.
  revalidatePath("/", "layout");
  return null;
}

/** WEB-16: delete a message. Returns why it was refused, or null once done. */
export async function removeMessage(id: string): Promise<string | null> {
  const res = await api(`/website-messages/${encodeURIComponent(id)}`, { method: "DELETE" });
  if (res.status === 400 || res.status === 404) return ((await res.json()) as ApiError).error.message;
  if (!res.ok) throw new Error(`DELETE /website-messages/:id failed with ${res.status}`);
  revalidatePath("/", "layout");
  return null;
}
