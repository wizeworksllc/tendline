import type { MyClient, MyClientList } from "@tendline/contracts";
import { api } from "@/lib/api";

/** VISIT-15: the consultant's own clients. */
export async function myClients(): Promise<MyClientList> {
  const res = await api("/me/clients");
  if (!res.ok) throw new Error(`GET /me/clients failed with ${res.status}`);
  return (await res.json()) as MyClientList;
}

/** One of the consultant's clients; null when it is not theirs. */
export async function myClient(id: string): Promise<MyClient | null> {
  const res = await api(`/me/clients/${encodeURIComponent(id)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GET /me/clients/:id failed with ${res.status}`);
  return (await res.json()) as MyClient;
}
