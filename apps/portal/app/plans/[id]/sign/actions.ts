"use server";
import { redirect } from "next/navigation";
import { api } from "@/lib/api";

/** PORTAL-03: sends the signature. Returns the API's message when it refuses; goes back to the plan when it is signed. */
export async function signPlan(planId: string, input: { signerId: string; name: string; signature: string | null; agreed: boolean }): Promise<string | null> {
  const res = await api(`/portal/plans/${encodeURIComponent(planId)}/sign`, { method: "POST", body: JSON.stringify(input) });
  if (res.ok) redirect(`/plans/${planId}?signed=1`);
  const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
  return body?.error?.message ?? "The signature could not be saved. Try again.";
}
