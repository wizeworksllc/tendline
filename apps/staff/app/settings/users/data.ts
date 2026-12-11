import type { StaffList } from "@tendline/contracts";
import { api } from "@/lib/api";

/** PLAT-01: everyone with an active staff account, with the count of inactive ones. */
export async function getPeople(): Promise<StaffList> {
  const res = await api("/staff");
  if (!res.ok) throw new Error(`GET /staff failed with ${res.status}`);
  return (await res.json()) as StaffList;
}
