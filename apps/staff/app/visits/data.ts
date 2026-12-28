import { cache } from "react";
import type { ApiError, IndividualNotePage, VisitDetail, VisitGoalValues, VisitList, VisitListQuery, VisitMap, VisitMapQuery, VisitOptions, VisitRange, VisitRangeQuery, VisitWeek } from "@tendline/contracts";
import { api } from "@/lib/api";

export type VisitFilters = VisitListQuery;

/** One day's visits. The API audits the read (PLAT-03). */
/** D-139: All holds the cancelled visits too. For a page that counts or lists only the visits that stand. */
export function withoutCancelled(list: VisitList): VisitList {
  return { ...list, items: list.items.filter((v) => v.status !== "cancelled"), counts: { ...list.counts, all: list.counts.all - list.counts.cancelled } };
}

export async function listVisits(f: VisitFilters): Promise<VisitList> {
  const params = new URLSearchParams(Object.entries(f).filter(([, v]) => v) as [string, string][]);
  const res = await api(`/visits?${params}`);
  if (!res.ok) throw new Error(`GET /visits failed with ${res.status}`);
  return (await res.json()) as VisitList;
}

/** Visits from one day to another, 50 a page (VISIT-01). A bad period comes back as its reason. The API audits the read. */
export async function rangeVisits(f: VisitRangeQuery): Promise<VisitRange | { error: string }> {
  const params = new URLSearchParams(Object.entries(f).filter(([, v]) => v) as [string, string][]);
  const res = await api(`/visits/range?${params}`);
  if (res.status === 400) return { error: ((await res.json()) as ApiError).error.message };
  if (!res.ok) throw new Error(`GET /visits/range failed with ${res.status}`);
  return (await res.json()) as VisitRange;
}

/** One day's check-in points for the map, initials only (D-47). The API audits the read. */
export async function mapVisits(f: VisitMapQuery): Promise<VisitMap> {
  const params = new URLSearchParams(Object.entries(f).filter(([, v]) => v) as [string, string][]);
  const res = await api(`/visits/map?${params}`);
  if (!res.ok) throw new Error(`GET /visits/map failed with ${res.status}`);
  return (await res.json()) as VisitMap;
}

/** One Monday-to-Sunday week of visits; this week when no date is given. region: only staff in that region (VISIT-01). The API audits the read (PLAT-03). */
export async function weekVisits(f: { week?: string | undefined; region?: string | undefined; staff?: string | undefined; client?: string | undefined }): Promise<VisitWeek> {
  const params = new URLSearchParams(Object.entries(f).filter(([, v]) => v) as [string, string][]);
  const res = await api(`/visits/week${params.size ? `?${params}` : ""}`);
  if (!res.ok) throw new Error(`GET /visits/week failed with ${res.status}`);
  return (await res.json()) as VisitWeek;
}

/** One visit, or null when this agency has none with that ID. */
export const getVisit = cache(async (id: string): Promise<VisitDetail | null> => {
  const res = await api(`/visits/${encodeURIComponent(id)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GET /visits/:id failed with ${res.status}`);
  return (await res.json()) as VisitDetail;
});

/** Clients with an open authorization, and the people who can be booked. */
export const visitOptions = cache(async (): Promise<VisitOptions> => {
  const res = await api("/visits/options");
  if (!res.ok) throw new Error(`GET /visits/options failed with ${res.status}`);
  return (await res.json()) as VisitOptions;
});

/** VISIT-07: the visit's clinical note and its template. The API audits the read (PLAT-03). */
/** GOAL-03: the goal data taken in the visit; null when the reader may not see goals. */
export const getVisitGoals = cache(async (id: string): Promise<VisitGoalValues | null> => {
  const res = await api(`/visits/${encodeURIComponent(id)}/goals`);
  if (res.status === 404 || res.status === 403) return null;
  if (!res.ok) throw new Error(`GET /visits/:id/goals failed with ${res.status}`);
  return (await res.json()) as VisitGoalValues;
});

export const getVisitNote = cache(async (id: string): Promise<IndividualNotePage | null> => {
  const res = await api(`/visits/${encodeURIComponent(id)}/note`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GET /visits/:id/note failed with ${res.status}`);
  return (await res.json()) as IndividualNotePage;
});
