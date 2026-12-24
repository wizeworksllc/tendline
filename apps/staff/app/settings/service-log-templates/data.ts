import type { ServiceLogTemplatesPage } from "@tendline/contracts";
import { api } from "@/lib/api";

/** VISIT-28: each service's current service log form; version 0 is the standard one. */
export async function getServiceLogTemplates(): Promise<ServiceLogTemplatesPage> {
  const res = await api("/settings/service-log-templates");
  if (!res.ok) throw new Error(`GET /settings/service-log-templates failed with ${res.status}`);
  return (await res.json()) as ServiceLogTemplatesPage;
}
