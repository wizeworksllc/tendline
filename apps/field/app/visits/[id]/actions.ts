"use server";

import type { ApiError, BehaviorTally, CheckInRequest, CheckOutRequest, GoalData, MileageClaim, VisitBehavior, VisitDetail, VisitGoal, VisitGoals } from "@tendline/contracts";
import { api } from "@/lib/api";

export type VisitResult = { visit: VisitDetail; error: null } | { visit: null; error: string };

async function send(path: string, body: object): Promise<VisitResult> {
  const res = await api(path, { method: "POST", body: JSON.stringify(body) });
  if (res.status === 400) return { visit: null, error: ((await res.json()) as ApiError).error.message };
  if (!res.ok) throw new Error(`POST ${path} failed with ${res.status}`);
  return { visit: (await res.json()) as VisitDetail, error: null };
}

/** VISIT-02, VISIT-05: check in with the visit code's token, or by hand with a reason. */
export async function checkIn(visitId: string, body: CheckInRequest): Promise<VisitResult> {
  return send(`/visits/${visitId}/check-in`, body);
}

/** VISIT-03: check out. Units are worked out on the server. */
export async function checkOut(visitId: string, body: CheckOutRequest): Promise<VisitResult> {
  return send(`/visits/${visitId}/check-out`, body);
}

/** EXP-02: claim different miles, with a reason. */
export async function saveMiles(visitId: string, body: MileageClaim): Promise<VisitResult> {
  const res = await api(`/visits/${visitId}/mileage`, { method: "PUT", body: JSON.stringify(body) });
  if (res.status === 400) return { visit: null, error: ((await res.json()) as ApiError).error.message };
  if (!res.ok) throw new Error(`PUT /visits/:id/mileage failed with ${res.status}`);
  return { visit: (await res.json()) as VisitDetail, error: null };
}

export type BehaviorResult = { items: BehaviorTally[]; error: null } | { items: null; error: string };

/** VISIT-08: the behavior tallies as they stand. */
export async function saveBehavior(visitId: string, items: BehaviorTally[]): Promise<BehaviorResult> {
  const res = await api(`/visits/${visitId}/behavior`, { method: "PUT", body: JSON.stringify({ items }) });
  if (res.status === 400) return { items: null, error: ((await res.json()) as ApiError).error.message };
  if (!res.ok) throw new Error(`PUT /visits/:id/behavior failed with ${res.status}`);
  return { items: ((await res.json()) as VisitBehavior).items, error: null };
}

export type GoalsResult = { items: VisitGoal[]; error: null } | { items: null; error: string };

/** GOAL-02: the data for every goal taken in the visit, as it stands. */
export async function saveGoals(visitId: string, items: GoalData[]): Promise<GoalsResult> {
  const res = await api(`/visits/${visitId}/goals`, { method: "PUT", body: JSON.stringify({ items }) });
  if (res.status === 400) return { items: null, error: ((await res.json()) as ApiError).error.message };
  if (!res.ok) throw new Error(`PUT /visits/:id/goals failed with ${res.status}`);
  return { items: ((await res.json()) as VisitGoals).items, error: null };
}

/** EXP-03: take an expense off the visit, until the note is signed. */
export async function removeExpense(visitId: string, expenseId: string): Promise<VisitResult> {
  const res = await api(`/visits/${visitId}/expenses/${expenseId}`, { method: "DELETE" });
  if (res.status === 400 || res.status === 404) return { visit: null, error: ((await res.json()) as ApiError).error.message };
  if (!res.ok) throw new Error(`DELETE /visits/:id/expenses/:id failed with ${res.status}`);
  return { visit: (await res.json()) as VisitDetail, error: null };
}
