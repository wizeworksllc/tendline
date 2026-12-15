import { notFound } from "next/navigation";
import type { PortalRoster, PortalShift } from "@tendline/contracts";
import { api } from "@/lib/api";

export { dayParam } from "./place";

/**
 * PORTAL-04: the Monday-to-Sunday week holding a day (this week when none), or with `to` the days from `from` to `to`
 * (a month, or one day). Anyone but a house manager gets Not found.
 */
export async function rosterFor(from: string | undefined, to?: string): Promise<PortalRoster> {
  const q = new URLSearchParams();
  if (from) q.set("from", from);
  if (from && to) q.set("to", to);
  const res = await api(`/portal/shifts${q.size ? `?${q}` : ""}`);
  if (res.status === 403 || res.status === 404) notFound();
  if (!res.ok) throw new Error(`GET /portal/shifts failed with ${res.status}`);
  return (await res.json()) as PortalRoster;
}

/** One shift, from the week of the day it starts on (`on`), or Not found. */
export async function shiftIn(id: string, on: string | undefined): Promise<{ roster: PortalRoster; shift: PortalShift }> {
  const roster = await rosterFor(on);
  const shift = roster.shifts.find((s) => s.id === id);
  if (!shift) notFound();
  return { roster, shift };
}
