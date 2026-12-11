import { cache } from "react";
import type { CredentialType, StaffDetail, StaffList, StaffListQuery } from "@tendline/contracts";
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
