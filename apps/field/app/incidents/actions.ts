"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { api } from "@/lib/api";
import { getWords } from "@/lib/lang";

const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();

/** QA-01: a report from the consultant app; opens it once sent. */
export async function reportIncident(_prev: { error: string } | null, form: FormData): Promise<{ error: string } | null> {
  const body = {
    occurredOn: text(form, "occurredOn"),
    occurredTime: text(form, "occurredTime"),
    place: text(form, "place"),
    kindId: text(form, "kindId"),
    clientId: text(form, "clientId") || null,
    staffIds: form.getAll("staffIds").map(String).filter(Boolean),
    whatHappened: text(form, "whatHappened"),
    injuries: text(form, "injuries"),
    actionTaken: text(form, "actionTaken"),
  };
  const res = await api("/incidents", { method: "POST", body: JSON.stringify(body) });
  if (!res.ok) {
    const err = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
    return { error: err?.error?.message ?? (await getWords()).t.incidents.notSent };
  }
  const { id } = (await res.json()) as { id: string };
  revalidatePath("/incidents", "layout");
  redirect(`/incidents/${id}`);
}
