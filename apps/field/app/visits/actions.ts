"use server";

import { revalidatePath } from "next/cache";
import { redirect, RedirectType } from "next/navigation";
import type { ApiError, MissedInput, ServiceLogPeople, ServiceLogPerson, VisitChangeScope, VisitDetail, VisitInput } from "@tendline/contracts";
import { readVisitAnswer, visitRequest, type VisitAnswer, type VisitSend } from "@tendline/ui/visit-form-payload";
import { api } from "@/lib/api";
import { clientName } from "@/lib/format";

/** What the form shows after a send the API did not take: its words, or what it asks the person to read first. */
export type BookingState = { error: string | null; warning: string | null; sent: number } | null;

const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();

/** A 400 is the form's error; a 409 NEEDS_OK a warning to read and tick (AUTH-05, SCHED-02). Anything else unexpected throws. */
async function send(prev: BookingState, path: string, method: string, body: object): Promise<{ state: BookingState; res: Response | null }> {
  const res = await api(path, { method, body: JSON.stringify(body) });
  const sent = (prev?.sent ?? 0) + 1;
  if (res.status === 400) return { state: { error: ((await res.json()) as ApiError).error.message, warning: null, sent }, res: null };
  if (res.status === 409) {
    const { error } = (await res.json()) as ApiError;
    if (error.code === "NEEDS_OK") return { state: { error: null, warning: error.message, sent }, res: null };
  }
  if (!res.ok) throw new Error(`${method} ${path} failed with ${res.status}`);
  revalidatePath("/", "layout");
  return { state: null, res };
}

/** VISIT-37 (D-170): what the visit form sends: a new visit, a weekly set of them, or changes to one of the person's own. */
export async function saveVisit(what: VisitSend): Promise<VisitAnswer> {
  const { path, init } = visitRequest(what);
  const answer = await readVisitAnswer(await api(path, init), what);
  if (answer.ok) revalidatePath("/", "layout");
  return answer;
}

/** SCHED-06: cancel one of the person's own visits that has not started, or it and its later repeats. Then its week. */
export async function cancelVisit(id: string, reason: string, scope: VisitChangeScope, later: number): Promise<string | null> {
  const body: VisitInput = { status: "cancelled", cancelReason: reason.trim(), scope: scope === "later" ? "later" : undefined };
  const { state, res } = await send(null, `/visits/${encodeURIComponent(id)}`, "PATCH", body);
  if (!res) return state?.error ?? state?.warning ?? null;
  const v = (await res.json()) as VisitDetail;
  redirect(`/visits/week?on=${v.scheduledStart.day}&cancelled=${scope === "later" ? later + 1 : 1}`, RedirectType.replace);
}

/** D-154: the individuals of the person's own visits, by the words typed. They go in the body, never an address or a log. */
export async function findMyPeople(q: string): Promise<ServiceLogPerson[]> {
  const res = await api("/me/service-logs/search", { method: "POST", body: JSON.stringify({ q }) });
  if (!res.ok) throw new Error(`POST /me/service-logs/search failed with ${res.status}`);
  return ((await res.json()) as ServiceLogPeople).people;
}

/** The same, as the search bar of a week or a month shows them (D-169). */
export async function findPeopleForBar(q: string): Promise<{ id: string; name: string }[]> {
  return (await findMyPeople(q)).map((c) => ({ id: c.id, name: clientName(c) }));
}

/** VISIT-01 (D-55): one of the person's own visits was due and did not happen, with the reason. Back to the visit. */
export async function markMissed(id: string, prev: BookingState, form: FormData): Promise<BookingState> {
  const body: MissedInput = { reason: text(form, "reason") as MissedInput["reason"], note: text(form, "note") || null };
  const { state, res } = await send(prev, `/visits/${encodeURIComponent(id)}/missed`, "POST", body);
  if (!res) return state;
  redirect(`/visits/${encodeURIComponent(id)}`, RedirectType.replace);
}
