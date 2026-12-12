import type { PlanTemplatesPage } from "@tendline/contracts";
import { api } from "@/lib/api";

/** CLIENT-03: each plan type's template. */
export async function getPlanTemplates(): Promise<PlanTemplatesPage> {
  const res = await api("/settings/plan-templates");
  if (!res.ok) throw new Error(`GET /settings/plan-templates failed with ${res.status}`);
  return (await res.json()) as PlanTemplatesPage;
}
