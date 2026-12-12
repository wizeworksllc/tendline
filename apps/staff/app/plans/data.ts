import { cache } from "react";
import type { PlanDetail, PlanList, PlanListQuery, PlanReviewers, PlansToReview, PlansToSign, PlanTemplate, SearchIndex } from "@tendline/contracts";
import { api } from "@/lib/api";

export type PlanFilters = PlanListQuery;

/** The current version of each plan, for one tab of the plans page. The API audits the read (PLAT-03). */
export async function listPlans(f: PlanFilters): Promise<PlanList> {
  const params = new URLSearchParams(Object.entries(f).filter(([, v]) => v) as [string, string][]);
  const res = await api(`/plans?${params}`);
  if (!res.ok) throw new Error(`GET /plans failed with ${res.status}`);
  return (await res.json()) as PlanList;
}

/** CLIENT-02: plans out for signature that wait for the signed-in person, oldest sent first. The API audits the read. */
export async function plansToSign(): Promise<PlansToSign> {
  const res = await api("/plans/to-sign");
  if (!res.ok) throw new Error(`GET /plans/to-sign failed with ${res.status}`);
  return (await res.json()) as PlansToSign;
}

/** CLIENT-02: drafts waiting for the signed-in person's review, oldest asked first. */
export async function plansToReview(): Promise<PlansToReview> {
  const res = await api("/plans/to-review");
  if (!res.ok) throw new Error(`GET /plans/to-review failed with ${res.status}`);
  return (await res.json()) as PlansToReview;
}

/** CLIENT-02: who may review this draft; the reader's supervisor first. */
export async function planReviewers(id: string): Promise<PlanReviewers> {
  const res = await api(`/plans/${encodeURIComponent(id)}/reviewers`);
  if (!res.ok) throw new Error(`GET /plans/:id/reviewers failed with ${res.status}`);
  return (await res.json()) as PlanReviewers;
}

/** One plan version, or null when this agency has none with that ID. */
export const getPlan = cache(async (id: string): Promise<PlanDetail | null> => {
  const res = await api(`/plans/${encodeURIComponent(id)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GET /plans/:id failed with ${res.status}`);
  return (await res.json()) as PlanDetail;
});

/** The agency's plan templates (CLIENT-03). */
export const planTemplates = cache(async (): Promise<PlanTemplate[]> => {
  const res = await api("/plan-templates");
  if (!res.ok) throw new Error(`GET /plan-templates failed with ${res.status}`);
  return ((await res.json()) as { items: PlanTemplate[] }).items;
});

/** Every client and staff member, for the new-plan and signer pickers. */
export const people = cache(async (): Promise<SearchIndex> => {
  const res = await api("/search-index");
  if (!res.ok) throw new Error(`GET /search-index failed with ${res.status}`);
  return (await res.json()) as SearchIndex;
});
