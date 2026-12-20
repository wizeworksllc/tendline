import { cache } from "react";
import type { Incident, IncidentList, IncidentOptions } from "@tendline/contracts";
import { api } from "@/lib/api";

/** QA-02: every incident the consultant sees: the ones they reported and those about their clients. `clientId`: only those about one individual. */
export const getIncidents = cache(async (clientId?: string): Promise<IncidentList> => {
  const res = await api(`/incidents?view=all${clientId ? `&client=${encodeURIComponent(clientId)}` : ""}`);
  if (!res.ok) throw new Error(`GET /incidents failed with ${res.status}`);
  return (await res.json()) as IncidentList;
});

export const getIncident = cache(async (id: string): Promise<Incident | null> => {
  const res = await api(`/incidents/${encodeURIComponent(id)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GET /incidents/:id failed with ${res.status}`);
  return (await res.json()) as Incident;
});

export const getOptions = cache(async (): Promise<IncidentOptions> => {
  const res = await api("/incidents/options");
  if (!res.ok) throw new Error(`GET /incidents/options failed with ${res.status}`);
  return (await res.json()) as IncidentOptions;
});
