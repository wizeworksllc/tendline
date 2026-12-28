import type { ApprovalList, ApprovalListQuery, ServiceLogAttention, UsageMonth, VisitPage, VisitPageQuery } from "@tendline/contracts";
import { api } from "@/lib/api";

export type ApprovalFilters = ApprovalListQuery;

/** The review queue, or the sent-back or auto-approved visits. The API audits the read (PLAT-03). */
export async function listApprovals(f: ApprovalFilters): Promise<ApprovalList> {
  const params = new URLSearchParams(Object.entries(f).filter(([, v]) => v) as [string, string][]);
  const res = await api(`/approvals?${params}`);
  if (!res.ok) throw new Error(`GET /approvals failed with ${res.status}`);
  return (await res.json()) as ApprovalList;
}

/** D-169, VISIT-35: the visits with where each one's service log stands, a page at a time. */
export async function listVisitPage(f: VisitPageQuery): Promise<VisitPage> {
  const res = await api(`/visits/list?${new URLSearchParams(Object.entries(f).filter(([, v]) => v) as [string, string][])}`);
  if (!res.ok) throw new Error(`GET /visits/list failed with ${res.status}`);
  return (await res.json()) as VisitPage;
}

/** VISIT-31: a month of what is authorized, booked, done and approved. This month when none is asked for. */
export async function getUsage(month: string | undefined): Promise<UsageMonth> {
  const res = await api(`/usage${month ? `?${new URLSearchParams({ month })}` : ""}`);
  if (!res.ok) throw new Error(`GET /usage failed with ${res.status}`);
  return (await res.json()) as UsageMonth;
}

/** D-154: what needs a look, in any month: the notice pill and the counts of the quick picks. */
export async function getAttention(): Promise<ServiceLogAttention> {
  const res = await api("/approvals/attention");
  if (!res.ok) throw new Error(`GET /approvals/attention failed with ${res.status}`);
  return (await res.json()) as ServiceLogAttention;
}
