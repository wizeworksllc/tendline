"use server";

import { revalidatePath } from "next/cache";
import { api } from "@/lib/api";

/** STAFF-06: the person ticks one of their own steps. False when it did not save. */
export async function tickStep(itemId: string, done: boolean): Promise<boolean> {
  const res = await api(`/checklist-items/${encodeURIComponent(itemId)}/tick`, { method: "POST", body: JSON.stringify({ done }) });
  if (res.ok) revalidatePath("/settings/profile");
  return res.ok;
}
