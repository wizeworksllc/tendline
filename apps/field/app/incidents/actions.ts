"use server";

import { revalidatePath } from "next/cache";
import type { Incident, IncidentInput } from "@tendline/contracts";
import { api } from "@/lib/api";
import { getWords } from "@/lib/lang";

export type SendResult = { error: string } | { id: string; supervisor: string | null };

/** QA-01 (D-100): send a new report (`id` null), or change one until it is reviewed. The screen moves on and shows the bar. */
export async function sendIncident(id: string | null, body: IncidentInput): Promise<SendResult> {
  const res = await api(id ? `/incidents/${encodeURIComponent(id)}` : "/incidents", { method: id ? "PATCH" : "POST", body: JSON.stringify(body) });
  if (!res.ok) {
    const err = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
    return { error: err?.error?.message ?? (await getWords()).t.incidents.notSent };
  }
  const x = (await res.json()) as Incident;
  revalidatePath("/incidents", "layout");
  return { id: x.id, supervisor: x.supervisor?.name ?? null };
}
