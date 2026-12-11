"use server";

import { revalidatePath } from "next/cache";
import { api } from "@/lib/api";
import { getWords } from "@/lib/lang";

/** CONTENT-04: the reader confirms the version they see. The API writes it to the audit log. */
export async function confirmItem(id: string): Promise<{ error: string } | null> {
  const res = await api(`/content/${encodeURIComponent(id)}/confirm`, { method: "POST", body: "{}" });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
    return { error: body?.error?.message ?? (await getWords()).t.library.notConfirmed };
  }
  revalidatePath("/", "layout");
  return null;
}
