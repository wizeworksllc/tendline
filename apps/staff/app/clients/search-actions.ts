"use server";

import type { ClientList, ClientSearch } from "@tendline/contracts";
import { api } from "@/lib/api";

/**
 * CLIENT-01 search by name or UCI. The words go in the request body, never a
 * URL, so no address bar, browser history or access log holds a client's name.
 */
export async function findClients(f: ClientSearch): Promise<ClientList> {
  const res = await api("/clients/search", { method: "POST", body: JSON.stringify(f) });
  if (!res.ok) throw new Error(`POST /clients/search failed with ${res.status}`);
  return (await res.json()) as ClientList;
}
