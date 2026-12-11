import type { CustomerList, FacilityList, FacilitySessionList } from "@tendline/contracts";
import { api, apiRaw } from "@/lib/api";

/** VISIT-10: every facility, active ones first. */
export async function getFacilities(): Promise<FacilityList> {
  const res = await api("/settings/facilities");
  if (!res.ok) throw new Error(`GET /settings/facilities failed with ${res.status}`);
  return (await res.json()) as FacilityList;
}

/** The private-pay customers a facility can be billed as. None when this role can't see billing. */
export async function getCustomerChoices(): Promise<{ id: string; name: string }[]> {
  // apiRaw: a role without billing gets no choice here, not the No access page.
  const res = await apiRaw("/private-pay/customers");
  if (res.status === 403) return [];
  if (!res.ok) throw new Error(`GET /private-pay/customers failed with ${res.status}`);
  return ((await res.json()) as CustomerList).customers.filter((c) => c.active).map((c) => ({ id: c.id, name: c.name }));
}

/** VISIT-10: a facility's sessions from 90 days back. */
export async function getSessions(facilityId: string): Promise<FacilitySessionList> {
  const res = await api(`/facility-sessions?facility=${encodeURIComponent(facilityId)}`);
  if (!res.ok) throw new Error(`GET /facility-sessions failed with ${res.status}`);
  return (await res.json()) as FacilitySessionList;
}
