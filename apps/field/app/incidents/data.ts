import { cache } from "react";
import type { IncidentList } from "@tendline/contracts";
import { api } from "@/lib/api";

/** QA-02: every incident the consultant sees, about one individual: for their page (VISIT-23). */
export const getIncidents = cache(async (clientId: string): Promise<IncidentList> => {
  const res = await api(`/incidents?view=all&size=10&client=${encodeURIComponent(clientId)}`);
  if (!res.ok) throw new Error(`GET /incidents failed with ${res.status}`);
  return (await res.json()) as IncidentList;
});
