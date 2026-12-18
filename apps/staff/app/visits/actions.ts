"use server";

import { redirect } from "next/navigation";
import type { MissedInput, SeriesEvery, VisitChangeScope, VisitDetail, VisitInput, VisitSeriesInput, VisitSeriesResult, Weekday } from "@tendline/contracts";
import type { FormState } from "@/lib/form-state";
import { acknowledged, submit } from "@/lib/submit";

const BASE = "/visits";
const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();

/** VISIT-01: book a visit, then show its day. SCHED-01: a booking that repeats books the series, then shows its first visit. */
export async function createVisit(prev: FormState, form: FormData): Promise<FormState> {
  if (form.get("repeat") === "yes") return createSeries(prev, form);
  const body: VisitInput = {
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
  const { state, res } = await submit(prev, form, { path: BASE, method: "POST", body, refresh: BASE });
  if (state.error || state.warning) return state;
  const made = (await res.json()) as VisitDetail;
  redirect(`${BASE}/${made.id}`);
}

/** SCHED-01, SCHED-02: book the repeats. The API lists the dates it will skip, and why, before it books the rest. */
async function createSeries(prev: FormState, form: FormData): Promise<FormState> {
  const ends = text(form, "ends");
  const body: VisitSeriesInput = {
    clientId: text(form, "clientId"),
    authorizationId: text(form, "authorizationId"),
    staffId: text(form, "staffId"),
    day: text(form, "day"),
    start: text(form, "start"),
    end: text(form, "end"),
    location: text(form, "location") as VisitSeriesInput["location"],
    facilityId: text(form, "facilityId") || null,
    weekdays: form.getAll("weekdays").map((d) => Number(d) as Weekday),
    every: Number(text(form, "every") || "1") as SeriesEvery,
    until: ends === "until" ? text(form, "until") || null : null,
    count: ends === "count" ? Number(text(form, "count")) || null : null,
    acknowledge: acknowledged(form),
  };
  const { state, res } = await submit(prev, form, { path: `${BASE}/series`, method: "POST", body, refresh: BASE });
  if (state.error || state.warning) return state;
  const made = (await res.json()) as VisitSeriesResult;
  redirect(`${BASE}/${made.firstVisitId}`);
}

/** The scope a move or cancel sent: this visit, or it and the later ones in its series (SCHED-01). */
const scopeOf = (form: FormData): VisitChangeScope | undefined => (form.get("scope") === "later" ? "later" : undefined);

/** Move a visit that has not started: another day, time, person or place. */
export async function moveVisit(id: string, prev: FormState, form: FormData): Promise<FormState> {
  const body: VisitInput = {
    staffId: text(form, "staffId"),
    day: text(form, "day"),
    start: text(form, "start"),
    end: text(form, "end"),
    location: text(form, "location") as VisitInput["location"],
    facilityId: text(form, "facilityId") || null,
    acknowledge: acknowledged(form),
    scope: scopeOf(form),
  };
  return (await submit(prev, form, { path: `${BASE}/${id}`, method: "PATCH", body, refresh: BASE })).state;
}

/** Cancel a visit that has not started. The reason stays on the record. */
export async function cancelVisit(id: string, prev: FormState, form: FormData): Promise<FormState> {
  const body: VisitInput = { status: "cancelled", cancelReason: text(form, "cancelReason"), scope: scopeOf(form) };
  return (await submit(prev, form, { path: `${BASE}/${id}`, method: "PATCH", body, refresh: BASE })).state;
}

/** VISIT-01 (D-55): a visit that was due and did not happen, with the reason. Nothing bills or pays. */
export async function markMissed(id: string, prev: FormState, form: FormData): Promise<FormState> {
  const body: MissedInput = { reason: text(form, "reason") as MissedInput["reason"], note: text(form, "note") || null };
  return (await submit(prev, form, { path: `${BASE}/${id}/missed`, method: "POST", body, refresh: BASE })).state;
}
