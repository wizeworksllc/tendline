import { notFound } from "next/navigation";
import type { FacilitySession } from "@tendline/contracts";
import { visitOptions } from "@/app/visits/data";
import { rights } from "@/lib/rights";
import { getFacilityHours, getPartner, getSessions } from "../../../data";
import type { OpenHours } from "../../../session-dialogs";

/**
 * VISIT-10 (D-131): what a session form page needs: the place, its sessions, who may run one and its hours.
 * Only those who change settings and read the schedule, the same as the buttons on the partner's page.
 */
export async function sessionPage(id: string) {
  const can = await rights();
  if (!can.settings || !can.see.visits) notFound();
  const [one, list, options, week] = await Promise.all([getPartner(id), getSessions(id), visitOptions(), getFacilityHours(id)]);
  if (!one) notFound();
  const open: OpenHours = { hours: week.windows, zone: options.timesZone ?? null };
  return { facility: one.facility, list, staff: options.staff, open };
}

/** One of the place's sessions, or the 404 page when the address names none of them. */
export function oneSession(items: FacilitySession[], sessionId: string): FacilitySession {
  const s = items.find((x) => x.id === sessionId);
  if (!s) notFound();
  return s;
}
