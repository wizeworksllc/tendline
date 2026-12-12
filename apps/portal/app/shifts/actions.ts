"use server";
import { redirect } from "next/navigation";
import type { PortalShiftInput } from "@tendline/contracts";
import { api } from "@/lib/api";

const nextDay = (day: string) => new Date(Date.parse(`${day}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

/** PORTAL-04: adds a shift. An end before the start is the next day. Returns why it was refused; goes to its week when added. */
export async function addShift(form: { personId: string; facilityId: string; day: string; start: string; end: string }): Promise<string | null> {
  const body: PortalShiftInput = {
    personId: form.personId,
    facilityId: form.facilityId,
    start: { day: form.day, time: form.start },
    end: { day: form.end <= form.start ? nextDay(form.day) : form.day, time: form.end },
  };
  const res = await api("/portal/shifts", { method: "POST", body: JSON.stringify(body) });
  if (res.ok) redirect(`/shifts?from=${form.day}`);
  const out = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
  return out?.error?.message ?? null;
}

/** PORTAL-04: takes a shift off the roster and stays on the week shown. */
export async function removeShift(id: string, from: string): Promise<void> {
  await api(`/portal/shifts/${encodeURIComponent(id)}`, { method: "DELETE" });
  redirect(`/shifts?from=${from}`);
}
