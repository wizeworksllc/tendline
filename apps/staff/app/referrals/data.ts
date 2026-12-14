import type { ReferralDetail, ReferralList, ReferralView } from "@tendline/contracts";
import { api } from "@/lib/api";

/** One view of the referral queue (REF-04, REF-05). The API audits the read. */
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
