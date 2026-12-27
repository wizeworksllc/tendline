import { cache } from "react";
import type { CrisisCallList, CrisisCallView, CrisisClient, OnCallWeek } from "@tendline/contracts";
import { api } from "@/lib/api";

/** One week of the on-call roster (CRISIS-01); this week when no Monday is given. */
export const onCallWeek = cache(async (week?: string): Promise<OnCallWeek> => {
  const res = await api(`/on-call${week ? `?week=${encodeURIComponent(week)}` : ""}`);
  if (!res.ok) throw new Error(`GET /on-call failed with ${res.status}`);
  return (await res.json()) as OnCallWeek;
});

export interface CallFilters {
  view: CrisisCallView;
  bcba?: string | undefined;
  /** One client's calls, for their record. */
  client?: string | undefined;
  sort?: string | undefined;
  size?: string | undefined;
  page?: string | undefined;
  /** The last few days, unpaged, for the crisis line page. */
  recent?: boolean;
}

/** Logged calls, newest first (CRISIS-02, CRISIS-05). The API audits the read. */
export async function listCalls(f: CallFilters): Promise<CrisisCallList> {
  const params = new URLSearchParams({ view: f.view });
  if (f.bcba) params.set("bcba", f.bcba);
  if (f.client) params.set("client", f.client);
  if (f.sort) params.set("sort", f.sort);
  if (f.size) params.set("size", f.size);
  if (f.page) params.set("page", f.page);
  if (f.recent) params.set("recent", "1");
  const res = await api(`/crisis-calls?${params}`);
  if (!res.ok) throw new Error(`GET /crisis-calls failed with ${res.status}`);
  return (await res.json()) as CrisisCallList;
}

export interface CrisisPick {
  id: string;
  firstName: string;
  lastName: string;
  uci: string | null;
  /** Has a final plan to open during the call. */
  plan: boolean;
}

/** Every client who can call, for the picker on the call screen. */
export const crisisClients = cache(async (): Promise<CrisisPick[]> => {
  const res = await api("/crisis-clients");
  if (!res.ok) throw new Error(`GET /crisis-clients failed with ${res.status}`);
  return ((await res.json()) as { items: CrisisPick[] }).items;
});

/** The client's plan, card and last calls for the call screen (CRISIS-03), or null when this agency has no such client. */
export const crisisClient = cache(async (id: string): Promise<CrisisClient | null> => {
  const res = await api(`/crisis-clients/${encodeURIComponent(id)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GET /crisis-clients/:id failed with ${res.status}`);
  return (await res.json()) as CrisisClient;
});
