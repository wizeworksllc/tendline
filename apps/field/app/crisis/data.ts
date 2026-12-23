import type { CrisisCallList, CrisisClient, CrisisClientRow, Directory, OnCallWeek, PhoneCall, PhoneCallList } from "@tendline/contracts";
import { api } from "@/lib/api";

async function get<T>(path: string): Promise<T> {
  const res = await api(path);
  if (!res.ok) throw new Error(`GET ${path} failed with ${res.status}`);
  return (await res.json()) as T;
}

/** Every client not discharged, where they are, and whether they have a crisis plan to open. */
export const crisisClients = async () => (await get<{ items: CrisisClientRow[] }>("/crisis-clients")).items;

/** The calls the reader took, newest first. */
export const myCalls = (page = 1) => get<CrisisCallList>(`/crisis-calls?view=all&mine=1&page=${page}`);

/** The client's crisis plan, last calls, contacts and where they are; null when there is no such client. */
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

/** Everyone who works here, with their work phone: who can go, and who does the next step. */
export const colleagues = async () => (await get<Directory>("/directory")).items.map(({ id, name, phone }) => ({ id, name, phone }));

/**
 * CRISIS-06: calls to the crisis number not logged yet; `on` is false without the phone add-on.
 * Only a reader who can log calls may list them: for anyone else (an Owner, Operations) the list is off, not an error.
 */
export async function phoneCalls(): Promise<PhoneCallList> {
  const res = await api("/phone-calls");
  if (res.status === 403) return { on: false, items: [] };
  if (!res.ok) throw new Error(`GET /phone-calls failed with ${res.status}`);
  return (await res.json()) as PhoneCallList;
}

/** One call from the crisis number, or null when there is none or it is logged already. */
export async function phoneCall(id: string | undefined): Promise<PhoneCall | null> {
  if (!id) return null;
  const res = await api(`/phone-calls/${encodeURIComponent(id)}`);
  if (res.status === 404 || res.status === 403) return null;
  if (!res.ok) throw new Error(`GET /phone-calls/:id failed with ${res.status}`);
  const call = (await res.json()) as PhoneCall;
  return call.logged ? null : call;
}
