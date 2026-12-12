"use server";

import { redirect } from "next/navigation";
import { AUDIT_CUSTOM_MAX_DAYS, type SearchIndex } from "@tendline/contracts";
import { api } from "@/lib/api";
import { listName } from "@/lib/clients";
import type { FormState } from "@/lib/form-state";
import { getWords } from "@/lib/lang";
import { refused } from "@/lib/submit";

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** PLAT-03: show the entries between two days. `keep` holds the other filters, so picking dates keeps them. */
export async function pickRange(keep: string, prev: FormState, form: FormData): Promise<FormState> {
  const from = String(form.get("from") ?? "");
  const to = String(form.get("to") ?? "");
  const w = (await getWords()).t.settings.audit.range;
  if (!DAY.test(from) || !DAY.test(to)) return refused(prev, form, w.bothDays);
  if (to < from) return refused(prev, form, w.lastBeforeFirst);
  if ((Date.parse(to) - Date.parse(from)) / 86_400_000 + 1 > AUDIT_CUSTOM_MAX_DAYS) return refused(prev, form, w.tooLong(AUDIT_CUSTOM_MAX_DAYS));
  const next = new URLSearchParams(keep);
  next.set("from", from);
  next.set("to", to);
  redirect(`/settings/audit-log?${next}`);
}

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
