import type { CrisisClient, OnCallWeek, StaffList } from "@tendline/contracts";
import { api } from "@/lib/api";

async function get<T>(path: string): Promise<T> {
  const res = await api(path);
  if (!res.ok) throw new Error(`GET ${path} failed with ${res.status}`);
  return (await res.json()) as T;
}

export type PickableClient = { id: string; firstName: string; lastName: string; uci: string | null; plan: boolean };

/** Every client not discharged, and whether they have a crisis plan to open. */
export const crisisClients = async () => (await get<{ items: PickableClient[] }>("/crisis-clients")).items;

/** The client's crisis plan, card and last calls; null when there is no such client. */
export async function crisisClient(id: string): Promise<CrisisClient | null> {
  const res = await api(`/crisis-clients/${encodeURIComponent(id)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GET /crisis-clients/:id failed with ${res.status}`);
  return (await res.json()) as CrisisClient;
}

/** This week's roster: who is on call now, and the agency's time now. */
export const onCallNow = () => get<OnCallWeek>("/on-call");

/** Active staff, for "who visits" on a follow-up. */
export const activeStaff = async () => (await get<StaffList>("/staff")).items.map((s) => ({ id: s.id, name: s.name }));
