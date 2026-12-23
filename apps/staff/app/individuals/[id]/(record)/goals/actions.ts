"use server";

import type { GoalStatus } from "@tendline/contracts";
import type { FormState } from "@/lib/form-state";
import { submit } from "@/lib/submit";

/** The goal as typed. Numbers are sent as typed numbers; the API says what is wrong with them. */
const goalOf = (form: FormData) => {
  const num = (k: string) => {
    const v = String(form.get(k) ?? "").trim().replace(",", ".");
    return v === "" ? null : Number(v);
  };
  return {
    name: form.get("name"),
    measure: form.get("measure"),
    method: form.get("method"),
    service: form.get("service"),
    target: num("target"),
    direction: form.get("direction"),
    metAfter: num("metAfter"),
  };
};

const refresh = (clientId: string) => `/individuals/${clientId}/goals`;

/** GOAL-01: a new goal for the client. */
export async function addGoal(clientId: string, prev: FormState, form: FormData): Promise<FormState> {
  return (await submit(prev, form, { path: `/clients/${encodeURIComponent(clientId)}/goals`, method: "POST", body: goalOf(form), refresh: refresh(clientId) })).state;
}

/** GOAL-01: change a goal; a new target is marked on its chart. */
export async function editGoal(clientId: string, goalId: string, prev: FormState, form: FormData): Promise<FormState> {
  return (await submit(prev, form, { path: `/goals/${encodeURIComponent(goalId)}`, method: "PATCH", body: goalOf(form), refresh: refresh(clientId) })).state;
}

/** GOAL-01: pause, resume or mark met. */
export async function setGoalStatus(clientId: string, goalId: string, status: GoalStatus, prev: FormState, form: FormData): Promise<FormState> {
  return (await submit(prev, form, { path: `/goals/${encodeURIComponent(goalId)}/status`, method: "POST", body: { status }, refresh: refresh(clientId) })).state;
}

/** GOAL-06: whether the family sees the goal in their portal. The switch sends "on". */
export async function setGoalFamily(clientId: string, goalId: string, prev: FormState, form: FormData): Promise<FormState> {
  const body = { shown: form.get("on") === "true" };
  return (await submit(prev, form, { path: `/goals/${encodeURIComponent(goalId)}/family`, method: "POST", body, refresh: refresh(clientId) })).state;
}
