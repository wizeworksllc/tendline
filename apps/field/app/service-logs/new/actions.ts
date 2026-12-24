"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ApiError, TypedServiceLogInput, VisitDetail } from "@tendline/contracts";
import { api } from "@/lib/api";

/** VISIT-30: the visit's day, times and place, kept as a log that is not submitted. Its page asks what was done. */
export async function addServiceLog(input: Pick<TypedServiceLogInput, "visitId" | "clientId" | "authorizationId" | "staffId" | "day" | "start" | "end" | "location">): Promise<{ error: string }> {
  const body: TypedServiceLogInput = { ...input, details: { servicesPerformed: null, additionalDetails: null, answers: {} }, submit: false };
  const res = await api("/service-logs", { method: "POST", body: JSON.stringify(body) });
  if (res.status === 400) return { error: ((await res.json()) as ApiError).error.message };
  if (!res.ok) throw new Error(`POST /service-logs failed with ${res.status}`);
  revalidatePath("/", "layout");
  redirect(`/visits/${((await res.json()) as VisitDetail).id}/service-log`);
}
