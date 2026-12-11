import { cache } from "react";
import type { ContentConfirmations, ContentDetail, ContentDraft, ContentList, ContentReach, ContentToday } from "@tendline/contracts";
import { api } from "@/lib/api";

/** CONTENT-01, CONTENT-02: the items this person may see, for one tab and audience. */
export async function listContent(view: string, audience: string | undefined): Promise<ContentList> {
  const q = new URLSearchParams(Object.entries({ view, audience }).filter(([, v]) => v) as [string, string][]);
  const res = await api(`/content?${q}`);
  if (!res.ok) throw new Error(`GET /content failed with ${res.status}`);
  return (await res.json()) as ContentList;
}

/** One item to read, or null when it is not there or not addressed to this person. Opening it records the read. */
export const getContent = cache(async (id: string, lang: string | undefined): Promise<ContentDetail | null> => {
  const res = await api(`/content/${encodeURIComponent(id)}${lang ? `?lang=${lang === "es" ? "es" : "en"}` : ""}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GET /content/:id failed with ${res.status}`);
  return (await res.json()) as ContentDetail;
});

/** The latest saved words and the versions, for the editor. Null when it is not there; throws when the person may not write. */
export async function getDraft(id: string): Promise<ContentDraft | null> {
  const res = await api(`/content/${encodeURIComponent(id)}/edit`);
  if (res.status === 404 || res.status === 403) return null;
  if (!res.ok) throw new Error(`GET /content/:id/edit failed with ${res.status}`);
  return (await res.json()) as ContentDraft;
}

/** CONTENT-04: who has confirmed. Null when the item is not published, or the person may not see it. */
export async function getConfirmations(id: string, view: string | undefined, region: string | undefined): Promise<ContentConfirmations | null> {
  const q = new URLSearchParams(Object.entries({ view, region }).filter(([, v]) => v) as [string, string][]);
  const res = await api(`/content/${encodeURIComponent(id)}/confirmations?${q}`);
  if (res.status === 404 || res.status === 403) return null;
  if (!res.ok) throw new Error(`GET /content/:id/confirmations failed with ${res.status}`);
  return (await res.json()) as ContentConfirmations;
}

/** How many staff an audience reaches, and the regions there are. */
export async function getReach(audience: string[], regions: string[]): Promise<ContentReach> {
  const q = new URLSearchParams({ audience: audience.join(","), regions: regions.join(",") });
  const res = await api(`/content/reach?${q}`);
  if (!res.ok) return { staff: 0, regions: [] };
  return (await res.json()) as ContentReach;
}

/** CONTENT-03: the cards for Today. An error leaves Today without them rather than breaking it. */
export async function getTodayContent(): Promise<ContentToday> {
  const res = await api("/me/content").catch(() => null);
  if (!res?.ok) return { cards: [], more: 0 };
  return (await res.json()) as ContentToday;
}
