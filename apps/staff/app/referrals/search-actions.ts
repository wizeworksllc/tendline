"use server";

import type { ReferralList } from "@tendline/contracts";
import { api } from "@/lib/api";
import type { ReferralFilters } from "./data";

/** REF-04: the referrals that hold the words typed. They go in the request's body, never in an address: a name in a URL is PHI. */
export async function findReferrals(f: ReferralFilters & { q: string }): Promise<ReferralList> {
  const res = await api("/referrals/search", { method: "POST", body: JSON.stringify(f) });
  if (!res.ok) throw new Error(`POST /referrals/search failed with ${res.status}`);
  return (await res.json()) as ReferralList;
}
