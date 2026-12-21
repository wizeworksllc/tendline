import type { KnownCoordinator, ReferralDetail, ReferralList, ReferralView } from "@tendline/contracts";
import { api } from "@/lib/api";

/** One view of the referral queue (REF-04, REF-05), with what to do first (D-117). The API audits the read. */
export async function listReferrals(view: ReferralView, page?: string, due?: "late"): Promise<ReferralList> {
  const params = new URLSearchParams({ view });
  if (page) params.set("page", page);
  if (due) params.set("due", due);
  const res = await api(`/referrals?${params}`);
  if (!res.ok) throw new Error(`GET /referrals failed with ${res.status}`);
  return (await res.json()) as ReferralList;
}

export async function getReferral(id: string): Promise<ReferralDetail | null> {
  const res = await api(`/referrals/${encodeURIComponent(id)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GET /referrals/:id failed with ${res.status}`);
  return (await res.json()) as ReferralDetail;
}

/** D-117: the Service Coordinators the agency already works with, for the Add referral form. */
export async function listCoordinators(): Promise<KnownCoordinator[]> {
  const res = await api("/referrals/coordinators");
  if (!res.ok) throw new Error(`GET /referrals/coordinators failed with ${res.status}`);
  return ((await res.json()) as { items: KnownCoordinator[] }).items;
}
