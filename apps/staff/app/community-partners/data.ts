import type { FacilityHours, FacilityList, FacilitySessionList, PartnerDetail, PartnerPlaces, TeamNotes } from "@tendline/contracts";
import { api } from "@/lib/api";

/** VISIT-10: every facility, active ones first: what a form offers to name. */
export async function getFacilities(): Promise<FacilityList> {
  const res = await api("/settings/facilities");
  if (!res.ok) throw new Error(`GET /settings/facilities failed with ${res.status}`);
  return (await res.json()) as FacilityList;
}

/** VISIT-17 (D-111): every place, with what the reader's roles let them see of it. */
export async function getPartners(): Promise<PartnerPlaces> {
  const res = await api("/partners");
  if (!res.ok) throw new Error(`GET /partners failed with ${res.status}`);
  return (await res.json()) as PartnerPlaces;
}

/** One place with its individuals and who to call; null when there is none with that ID. */
export async function getPartner(id: string): Promise<PartnerDetail | null> {
  const res = await api(`/partners/${encodeURIComponent(id)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GET /partners/:id failed with ${res.status}`);
  return (await res.json()) as PartnerDetail;
}

/** D-127: the hours a place is open, and the agency's clock they are on. */
export async function getFacilityHours(id: string): Promise<FacilityHours> {
  const res = await api(`/settings/facilities/${encodeURIComponent(id)}/hours`);
  if (!res.ok) throw new Error(`GET /settings/facilities/:id/hours failed with ${res.status}`);
  return (await res.json()) as FacilityHours;
}

/** VISIT-10: a place's sessions from 90 days back, and any older one still to fix. */
export async function getSessions(facilityId: string): Promise<FacilitySessionList> {
  const res = await api(`/facility-sessions?facility=${encodeURIComponent(facilityId)}`);
  if (!res.ok) throw new Error(`GET /facility-sessions failed with ${res.status}`);
  return (await res.json()) as FacilitySessionList;
}

/** VISIT-20 (D-128): the submitted notes about the people who belong at a place now, a page of them; null when the reader's role reads none. */
export async function getPlaceNotes(id: string, page = 1): Promise<TeamNotes | null> {
  const res = await api(`/me/places/partners/${encodeURIComponent(id)}/notes?page=${page}`);
  if (res.status === 403 || res.status === 404) return null;
  if (!res.ok) throw new Error(`GET /me/places/partners/:id/notes failed with ${res.status}`);
  return (await res.json()) as TeamNotes;
}
