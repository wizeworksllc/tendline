"use server";

import { revalidatePath } from "next/cache";
import type { TimeEntry, TimeEntryInput } from "@tendline/contracts";
import { api } from "@/lib/api";
import { getWords } from "@/lib/lang";

export type SaveResult = { error: string } | { id: string; day: string };

const errorOf = async (res: Response) => {
  const err = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
  return { error: err?.error?.message ?? (await getWords()).t.travel.notSaved };
};

/** TIME-01, TIME-03 (D-101): log time (`id` null), or change or fix an entry not yet approved. The screen moves on and shows the bar. */
export async function saveTime(id: string | null, body: TimeEntryInput): Promise<SaveResult> {
  const res = await api(id ? `/me/time/${encodeURIComponent(id)}` : "/me/time", { method: id ? "PATCH" : "POST", body: JSON.stringify(body) });
  if (!res.ok) return errorOf(res);
  const x = (await res.json()) as TimeEntry;
  revalidatePath("/time", "layout");
  return { id: x.id, day: x.day };
}

/** TIME-01: take back an entry not yet approved. */
export async function removeTime(id: string): Promise<{ error: string } | { ok: true }> {
  const res = await api(`/me/time/${encodeURIComponent(id)}`, { method: "DELETE" });
  if (!res.ok) return errorOf(res);
  revalidatePath("/time", "layout");
  return { ok: true };
}
