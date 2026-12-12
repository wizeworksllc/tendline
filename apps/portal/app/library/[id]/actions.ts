"use server";
import { revalidatePath } from "next/cache";
import { api } from "@/lib/api";

/** CONTENT-04: the person confirms the version they see. The API writes it to the audit log. Null when saved, else the API's message. */
export async function confirmItem(id: string, fallback: string): Promise<{ error: string } | null> {
  const res = await api(`/portal/content/${encodeURIComponent(id)}/confirm`, { method: "POST", body: "{}" });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
    return { error: body?.error?.message ?? fallback };
  }
  revalidatePath("/", "layout");
  return null;
}
