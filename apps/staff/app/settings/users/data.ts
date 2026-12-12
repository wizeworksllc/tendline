import type { PortalUserList, StaffList } from "@tendline/contracts";
import { api } from "@/lib/api";

/** PLAT-01: everyone with an active staff account, with the count of inactive ones. */
export async function getPeople(): Promise<StaffList> {
  const res = await api("/staff");
  if (!res.ok) throw new Error(`GET /staff failed with ${res.status}`);
  return (await res.json()) as StaffList;
}

/** PORTAL-01: everyone who can sign in to the portal, each once. The API audits the read. */
export async function getPortalUsers(): Promise<PortalUserList> {
  const res = await api("/settings/portal-users");
  if (!res.ok) throw new Error(`GET /settings/portal-users failed with ${res.status}`);
  return (await res.json()) as PortalUserList;
}
