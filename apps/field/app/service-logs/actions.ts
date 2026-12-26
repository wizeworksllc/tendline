"use server";

import { revalidatePath } from "next/cache";
import type { ApiError, ServiceLogPeople, ServiceLogPerson, TypedServiceLogInput, VisitDetail } from "@tendline/contracts";
import { api } from "@/lib/api";

export type AddedLog = { id: string; error: null } | { id: null; error: string };

/** VISIT-30: the visit's day, times and place, kept as a log that is not submitted. The open log then asks what was done. */
export async function addServiceLog(input: Pick<TypedServiceLogInput, "visitId" | "clientId" | "authorizationId" | "staffId" | "day" | "start" | "end" | "location">): Promise<AddedLog> {
  const body: TypedServiceLogInput = { ...input, details: { servicesPerformed: null, additionalDetails: null, answers: {} }, submit: false };
  const res = await api("/service-logs", { method: "POST", body: JSON.stringify(body) });
  if (res.status === 400) return { id: null, error: ((await res.json()) as ApiError).error.message };
  if (!res.ok) throw new Error(`POST /service-logs failed with ${res.status}`);
  revalidatePath("/", "layout");
  return { id: ((await res.json()) as VisitDetail).id, error: null };
}

/** D-154: the individuals of the person's own service logs, by the words typed. They go in the body, never an address or a log. */
export async function findMyLogPeople(q: string): Promise<ServiceLogPerson[]> {
  const res = await api("/me/service-logs/search", { method: "POST", body: JSON.stringify({ q }) });
  if (!res.ok) throw new Error(`POST /me/service-logs/search failed with ${res.status}`);
  return ((await res.json()) as ServiceLogPeople).people;
}
