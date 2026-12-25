"use server";
import { redirect, RedirectType } from "next/navigation";
import { api } from "@/lib/api";

/** PORTAL-03: sends the change request. Returns the API's message when it refuses; goes back to the plan when it is sent. */
export async function askChange(planId: string, note: string): Promise<string | null> {
  const res = await api(`/portal/plans/${encodeURIComponent(planId)}/change`, { method: "POST", body: JSON.stringify({ note }) });
  if (res.ok) redirect(`/plans/${planId}?asked=1`, RedirectType.replace);
  const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
  return body?.error?.message ?? null;
}
