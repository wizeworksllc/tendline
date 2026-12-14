import type { CrisisClient, OnCallWeek, PhoneCall, PhoneCallList, StaffList } from "@tendline/contracts";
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

/** CRISIS-01 (F16): another week of the roster, from its Monday: next week holds the next shifts on a Sunday night. */
export const onCallWeek = (monday: string) => get<OnCallWeek>(`/on-call?week=${encodeURIComponent(monday)}`);

/** Active staff, for "who visits" on a follow-up. */
export const activeStaff = async () => (await get<StaffList>("/staff")).items.map((s) => ({ id: s.id, name: s.name }));

/** CRISIS-06: calls to the crisis number not logged yet; `on` is false without the phone add-on. */
export const phoneCalls = () => get<PhoneCallList>("/phone-calls");

/** One call from the crisis number, or null when there is none or it is logged already. */
export async function phoneCall(id: string | undefined): Promise<PhoneCall | null> {
  if (!id) return null;
  const res = await api(`/phone-calls/${encodeURIComponent(id)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GET /phone-calls/:id failed with ${res.status}`);
  const call = (await res.json()) as PhoneCall;
  return call.logged ? null : call;
}
