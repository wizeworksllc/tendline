"use server";

import { revalidatePath } from "next/cache";
import { redirect, RedirectType } from "next/navigation";
import type { ApiError, MissedInput, SeriesEvery, ServiceLogPeople, ServiceLogPerson, TypedServiceLogInput, VisitChangeScope, VisitDetail, VisitInput, VisitSeriesInput, VisitSeriesResult, Weekday } from "@tendline/contracts";
import { api } from "@/lib/api";
import { clientName } from "@/lib/format";

/** What the form shows after a send the API did not take: its words, or what it asks the person to read first. */
export type BookingState = { error: string | null; warning: string | null; sent: number } | null;

const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
const acknowledged = (form: FormData) => form.get("acknowledge") === "yes";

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

/**
 * SCHED-06 (D-126): book one of the person's own visits, or a weekly series of
 * them (SCHED-01). Then the month it starts in, saying how many were booked.
 */
export async function bookVisits(prev: BookingState, form: FormData): Promise<BookingState> {
  const one: VisitInput = {
    clientId: text(form, "clientId"),
    authorizationId: text(form, "authorizationId"),
    staffId: text(form, "staffId"),
    day: text(form, "day"),
    start: text(form, "start"),
    end: text(form, "end"),
    location: text(form, "location") as VisitInput["location"],
    facilityId: text(form, "facilityId") || null,
    acknowledge: acknowledged(form),
  };
  let made = 1;
  if (form.get("repeat") === "yes") {
    const ends = text(form, "ends");
    const series: VisitSeriesInput = {
      ...(one as Required<Pick<VisitSeriesInput, "clientId" | "authorizationId" | "staffId" | "day" | "start" | "end" | "location">>),
      facilityId: one.facilityId ?? null,
      acknowledge: one.acknowledge ?? false,
      weekdays: form.getAll("weekdays").map((d) => Number(d) as Weekday),
      every: Number(text(form, "every") || "1") as SeriesEvery,
      until: ends === "until" ? text(form, "until") || null : null,
      count: ends === "count" ? Number(text(form, "count")) || null : null,
    };
    const { state, res } = await send(prev, "/visits/series", "POST", series);
    if (!res) return state;
    made = ((await res.json()) as VisitSeriesResult).made;
  } else {
    const { state, res } = await send(prev, "/visits", "POST", one);
    if (!res) return state;
  }
  redirect(`/visits/month?month=${encodeURIComponent((one.day ?? "").slice(0, 7))}&booked=${made}`, RedirectType.replace);
}

const scopeOf = (form: FormData): VisitChangeScope | undefined => (form.get("scope") === "later" ? "later" : undefined);

/** SCHED-06: move one of the person's own visits that has not started, or it and its later repeats. Back to the visit. */
export async function changeVisit(id: string, prev: BookingState, form: FormData): Promise<BookingState> {
  const scope = scopeOf(form);
  const body: VisitInput = {
    ...(scope ? {} : { day: text(form, "day") }),
    start: text(form, "start"),
    end: text(form, "end"),
    location: text(form, "location") as VisitInput["location"],
    facilityId: text(form, "facilityId") || null,
    acknowledge: acknowledged(form),
    scope,
  };
  const { state, res } = await send(prev, `/visits/${encodeURIComponent(id)}`, "PATCH", body);
  if (!res) return state;
  redirect(`/visits/${encodeURIComponent(id)}?changed=1`, RedirectType.replace);
}

/** SCHED-06: cancel one of the person's own visits that has not started, or it and its later repeats. Then its week. */
export async function cancelVisit(id: string, reason: string, scope: VisitChangeScope, later: number): Promise<string | null> {
  const body: VisitInput = { status: "cancelled", cancelReason: reason.trim(), scope: scope === "later" ? "later" : undefined };
  const { state, res } = await send(null, `/visits/${encodeURIComponent(id)}`, "PATCH", body);
  if (!res) return state?.error ?? state?.warning ?? null;
  const v = (await res.json()) as VisitDetail;
  redirect(`/visits/week?on=${v.scheduledStart.day}&cancelled=${scope === "later" ? later + 1 : 1}`, RedirectType.replace);
}

export type AddedVisit = { id: string; error: null } | { id: null; error: string };

/** VISIT-30: a visit that already happened: its day, times and place, kept as a log that is not submitted. The open log then asks what was done. */
export async function addPastVisit(input: Pick<TypedServiceLogInput, "visitId" | "clientId" | "authorizationId" | "staffId" | "day" | "start" | "end" | "location">): Promise<AddedVisit> {
  const body: TypedServiceLogInput = { ...input, details: { servicesPerformed: null, additionalDetails: null, answers: {} }, submit: false };
  const res = await api("/service-logs", { method: "POST", body: JSON.stringify(body) });
  if (res.status === 400) return { id: null, error: ((await res.json()) as ApiError).error.message };
  if (!res.ok) throw new Error(`POST /service-logs failed with ${res.status}`);
  revalidatePath("/", "layout");
  return { id: ((await res.json()) as VisitDetail).id, error: null };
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
