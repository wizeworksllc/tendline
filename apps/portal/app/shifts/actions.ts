"use server";
import type { PortalRoster, PortalShiftInput } from "@tendline/contracts";
import { api } from "@/lib/api";

/** What the form sends: one day, and a start and end on the clock. */
export interface ShiftFields {
  personId: string;
  facilityId: string;
  day: string;
  start: string;
  end: string;
}

/** Done: the Monday of the week the shift is in, to show next. Refused: why, or null when the API gave no reason. */
export type ShiftResult = { ok: true; from: string } | { ok: false; message: string | null };

const nextDay = (day: string) => new Date(Date.parse(`${day}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

/** An end before the start is the next day. */
function inputOf(form: ShiftFields): PortalShiftInput {
  return {
    personId: form.personId,
    facilityId: form.facilityId,
    start: { day: form.day, time: form.start },
    end: { day: form.end <= form.start ? nextDay(form.day) : form.day, time: form.end },
  };
}

async function resultOf(res: Response): Promise<ShiftResult> {
  if (res.ok) return { ok: true, from: ((await res.json()) as PortalRoster).from };
  const out = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
  return { ok: false, message: out?.error?.message ?? null };
}

/** PORTAL-04: adds a shift. */
export async function addShift(form: ShiftFields): Promise<ShiftResult> {
  return resultOf(await api("/portal/shifts", { method: "POST", body: JSON.stringify(inputOf(form)) }));
}

/** PORTAL-04: changes who, where and when. */
export async function changeShift(id: string, form: ShiftFields): Promise<ShiftResult> {
  return resultOf(await api(`/portal/shifts/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify(inputOf(form)) }));
}

/** PORTAL-04: takes a shift off the roster. */
export async function removeShift(id: string): Promise<ShiftResult> {
  return resultOf(await api(`/portal/shifts/${encodeURIComponent(id)}`, { method: "DELETE" }));
}

/** PORTAL-04: Undo after a remove: the same shift again. */
export async function restoreShift(input: PortalShiftInput): Promise<ShiftResult> {
  return resultOf(await api("/portal/shifts", { method: "POST", body: JSON.stringify(input) }));
}
