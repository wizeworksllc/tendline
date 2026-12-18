"use server";

import { redirect } from "next/navigation";
import type { StaffDetail, StaffInput } from "@tendline/contracts";
import type { FormState } from "@/lib/form-state";
import { submit } from "@/lib/submit";
import { readWeek } from "@tendline/ui/week-lines";

const BASE = "/staff";

/** The staff fields present in a form. Each dialog sends only its own fields. */
function staffBody(form: FormData): StaffInput {
  const body: Record<string, unknown> = {};
  for (const key of new Set(form.keys())) {
    if (key.startsWith("$") || key.endsWith("-shown")) continue;
    if (key === "roles" || key === "languages") body[key] = form.getAll(key).map(String);
    else if (key === "active") body.active = form.get(key) === "true";
    else body[key] = String(form.get(key) ?? "").trim();
  }
  // A dialog showing the boxes sends "<name>-shown", so none ticked means none.
  for (const list of ["roles", "languages"]) if (form.has(`${list}-shown`)) body[list] ??= [];
  return body as StaffInput;
}

/** STAFF-01: add someone, then open their page. Refreshes everywhere: names show on client pages too. */
export async function createStaff(prev: FormState, form: FormData): Promise<FormState> {
  const { state, res } = await submit(prev, form, { path: BASE, method: "POST", body: staffBody(form), refresh: "/" });
  if (state.error || state.warning) return state;
  const id = ((await res.json()) as StaffDetail).id;
  // PLAT-01: the invitation goes with the new person unless the box was cleared. If it fails, their page offers Invite.
  if (form.get("invite") === "now") await submit(prev, form, { path: `${BASE}/${encodeURIComponent(id)}/invite`, method: "POST", body: {}, refresh: "/" });
  redirect(`${BASE}/${id}`);
}

export async function updateStaff(id: string, prev: FormState, form: FormData): Promise<FormState> {
  const path = `${BASE}/${encodeURIComponent(id)}`;
  return (await submit(prev, form, { path, method: "PATCH", body: staffBody(form), refresh: "/" })).state;
}

/** PLAT-01 flow 10: switch someone off now, or at the end of the last day picked (D-59). */
export async function deactivateStaff(id: string, prev: FormState, form: FormData): Promise<FormState> {
  const path = `${BASE}/${encodeURIComponent(id)}`;
  const leavesOn = String(form.get("leavesOn") ?? "").trim();
  return (await submit(prev, form, { path, method: "PATCH", body: leavesOn ? { leavesOn } : { active: false }, refresh: "/" })).state;
}

/** STAFF-02: a new credential, or the renewed one. */
export async function addCredential(id: string, prev: FormState, form: FormData): Promise<FormState> {
  const body = {
    credentialTypeId: form.get("credentialTypeId"),
    number: String(form.get("number") ?? "").trim() || null,
    issuedOn: String(form.get("issuedOn") ?? "") || null,
    expiresOn: String(form.get("expiresOn") ?? "") || null,
  };
  const path = `${BASE}/${encodeURIComponent(id)}/credentials`;
  return (await submit(prev, form, { path, method: "POST", body, refresh: "/" })).state;
}

/** DASH-04: a monthly hour target from a month on. Refreshes the Reports pages too. */
export async function setHourTarget(id: string, prev: FormState, form: FormData): Promise<FormState> {
  const typed = String(form.get("hours") ?? "").trim();
  const body = { startsOn: String(form.get("startsOn") ?? ""), hours: typed === "" ? null : Number(typed) };
  const path = `${BASE}/${encodeURIComponent(id)}/hour-target`;
  return (await submit(prev, form, { path, method: "POST", body, refresh: "/" })).state;
}

/** PLAT-01: email this person a link to set their password and sign in. Sending again sends a new link. */
export async function inviteStaff(id: string, prev: FormState, form: FormData): Promise<FormState> {
  const path = `${BASE}/${encodeURIComponent(id)}/invite`;
  return (await submit(prev, form, { path, method: "POST", body: {}, refresh: "/" })).state;
}

/** SCHED-03: the whole week of hours this person can work. */
export async function saveStaffHours(id: string, prev: FormState, form: FormData): Promise<FormState> {
  const body = { windows: readWeek(form, false) };
  return (await submit(prev, form, { path: `${BASE}/${encodeURIComponent(id)}/availability`, method: "PUT", body, refresh: `${BASE}/${id}` })).state;
}
