import { cache } from "react";
import type { ChecklistSteps, CredentialType, StaffAvailability, StaffChecklists, StaffDetail, StaffDocuments, StaffList, StaffListQuery } from "@tendline/contracts";
import { api } from "@/lib/api";

export type StaffFilters = StaffListQuery;

/** One page of the staff list (STAFF-01). */
export async function listStaffPage(f: StaffFilters): Promise<StaffList> {
  const params = new URLSearchParams(Object.entries({ page: "1", ...f }).filter(([, v]) => v) as [string, string][]);
  const res = await api(`/staff?${params}`);
  if (!res.ok) throw new Error(`GET /staff failed with ${res.status}`);
  return (await res.json()) as StaffList;
}

/** One staff member, or null when this agency has none with that ID. */
export const getStaff = cache(async (id: string): Promise<StaffDetail | null> => {
  const res = await api(`/staff/${encodeURIComponent(id)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GET /staff/:id failed with ${res.status}`);
  return (await res.json()) as StaffDetail;
});

export const listCredentialTypes = cache(async (): Promise<CredentialType[]> => {
  const res = await api("/credential-types");
  if (!res.ok) throw new Error(`GET /credential-types failed with ${res.status}`);
  return ((await res.json()) as { items: CredentialType[] }).items;
});

/** STAFF-05: the files on one person's record, for the office. Asked once: the frame counts them and the tab shows them. */
export const getStaffDocuments = cache(async (id: string): Promise<StaffDocuments> => {
  const res = await api(`/staff/${encodeURIComponent(id)}/documents`);
  if (!res.ok) throw new Error(`GET /staff/:id/documents failed with ${res.status}`);
  return (await res.json()) as StaffDocuments;
});

/** STAFF-06: one person's onboarding and offboarding lists, for the office. */
export const getChecklists = cache(async (id: string): Promise<StaffChecklists> => {
  const res = await api(`/staff/${encodeURIComponent(id)}/checklists`);
  if (!res.ok) throw new Error(`GET /staff/:id/checklists failed with ${res.status}`);
  return (await res.json()) as StaffChecklists;
});

/** STAFF-05, STAFF-06: the reader's own files and lists, for Settings: Profile. */
export async function getMine(): Promise<{ documents: StaffDocuments; checklists: StaffChecklists }> {
  const [d, c] = await Promise.all([api("/me/documents"), api("/me/checklists")]);
  if (!d.ok || !c.ok) throw new Error(`GET /me/documents or /me/checklists failed with ${d.ok ? c.status : d.status}`);
  return { documents: (await d.json()) as StaffDocuments, checklists: (await c.json()) as StaffChecklists };
}

/** STAFF-06: the agency's steps, for Settings: Onboarding. */
export async function getSteps(): Promise<ChecklistSteps> {
  const res = await api("/settings/checklists");
  if (!res.ok) throw new Error(`GET /settings/checklists failed with ${res.status}`);
  return (await res.json()) as ChecklistSteps;
}

/** SCHED-03: the hours this person can work; null when the reader may not see them. */
export const getStaffHours = cache(async (id: string): Promise<StaffAvailability | null> => {
  const res = await api(`/staff/${encodeURIComponent(id)}/availability`);
  if (res.status === 404 || res.status === 403) return null;
  if (!res.ok) throw new Error(`GET /staff/:id/availability failed with ${res.status}`);
  return (await res.json()) as StaffAvailability;
});
