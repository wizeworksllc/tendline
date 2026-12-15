import { notFound } from "next/navigation";
import type { PortalRoster, PortalShift } from "@tendline/contracts";
import { api } from "@/lib/api";

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** A day from the address, or undefined when it is not one. */
export const dayParam = (x: string | undefined) => (x && DAY.test(x) ? x : undefined);

/** PORTAL-04: the Monday-to-Sunday week holding a day (this week when none). Anyone but a house manager gets Not found. */
export async function rosterFor(from: string | undefined): Promise<PortalRoster> {
  const res = await api(`/portal/shifts${from ? `?from=${from}` : ""}`);
  if (res.status === 403 || res.status === 404) notFound();
  if (!res.ok) throw new Error(`GET /portal/shifts failed with ${res.status}`);
  return (await res.json()) as PortalRoster;
}

/** One shift from the week the roster showed it in, or Not found. */
export async function shiftIn(id: string, from: string | undefined): Promise<{ roster: PortalRoster; shift: PortalShift }> {
  const roster = await rosterFor(from);
  const shift = roster.shifts.find((s) => s.id === id);
  if (!shift) notFound();
  return { roster, shift };
}
