"use server";

import type { SearchIndex } from "@tendline/contracts";
import { api } from "@/lib/api";
import { listName } from "@/lib/clients";

/**
 * PLAT-03: the clients the audit log's search box can pick, by name. They come
 * in a POST, after the page has loaded, so a client's name is never in the
 * address or the page's first HTML; picking one puts only its ID in the address.
 */
export async function auditClients(): Promise<{ id: string; name: string }[]> {
  const res = await api("/search-index");
  if (!res.ok) throw new Error(`GET /search-index failed with ${res.status}`);
  const index = (await res.json()) as SearchIndex;
  return index.clients.map((c) => ({ id: c.id, name: listName(c) })).sort((a, b) => a.name.localeCompare(b.name));
}
