import { cache } from "react";
import type { Incident, IncidentCounts, IncidentKind, IncidentList, IncidentOptions, IncidentView, SirWrittenView, SpecialReportList } from "@tendline/contracts";
import { api } from "@/lib/api";

/** QA-02: incidents the reader sees, under one view. The API audits the read. */
export async function listIncidents(query: { view?: IncidentView; client?: string; facility?: string; sort?: string; size?: string; page?: string }): Promise<IncidentList> {
  const params = new URLSearchParams(Object.entries(query).filter((e): e is [string, string] => typeof e[1] === "string" && e[1] !== ""));
  const res = await api(`/incidents${params.size ? `?${params}` : ""}`);
  if (!res.ok) throw new Error(`GET /incidents failed with ${res.status}`);
  return (await res.json()) as IncidentList;
}

/** One incident, or null when it is not the reader's to see. */
export const getIncident = cache(async (id: string): Promise<Incident | null> => {
  const res = await api(`/incidents/${encodeURIComponent(id)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GET /incidents/:id failed with ${res.status}`);
  return (await res.json()) as Incident;
});

export const incidentOptions = cache(async (): Promise<IncidentOptions> => {
  const res = await api("/incidents/options");
  if (!res.ok) throw new Error(`GET /incidents/options failed with ${res.status}`);
  return (await res.json()) as IncidentOptions;
});

/** QA-02, QA-03: waiting for the reader's review, and (Owner, Operations) corrective actions overdue. */
export async function incidentCounts(): Promise<IncidentCounts> {
  const res = await api("/incidents/counts");
  if (!res.ok) throw new Error(`GET /incidents/counts failed with ${res.status}`);
  return (await res.json()) as IncidentCounts;
}

export async function incidentKinds(): Promise<IncidentKind[]> {
  const res = await api("/incident-kinds");
  if (!res.ok) throw new Error(`GET /incident-kinds failed with ${res.status}`);
  return ((await res.json()) as { items: IncidentKind[] }).items;
}

/** QA-05, QA-06 (D-102): special reports still due, and those sent in the last 30 days. The office only. */
export async function listSpecialReports(): Promise<SpecialReportList> {
  const res = await api("/special-reports");
  if (!res.ok) throw new Error(`GET /special-reports failed with ${res.status}`);
  return (await res.json()) as SpecialReportList;
}

/** D-102 part 2: the written report, or null when it is not the reader's (the office's only). */
export async function getWritten(id: string): Promise<SirWrittenView | null> {
  const res = await api(`/special-reports/${encodeURIComponent(id)}/written`);
  if (res.status === 404 || res.status === 403) return null;
  if (!res.ok) throw new Error(`GET /special-reports/:id/written failed with ${res.status}`);
  return (await res.json()) as SirWrittenView;
}
