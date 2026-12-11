import { cache } from "react";
import type { ContentList, ContentToday } from "@tendline/contracts";
import { api, apiRaw } from "@/lib/api";
import { fieldLang } from "@/lib/lang";

/**
 * CONTENT-03: Today's news cards. Today must open without them, so a failed
 * call (the API down, a refusal) leaves the section out instead of failing the day.
 */
export const getMyContent = cache(async (): Promise<ContentToday | null> => {
  const res = await apiRaw(`/me/content?lang=${await fieldLang()}`).catch(() => null);
  return res?.ok ? ((await res.json()) as ContentToday) : null;
});

/** CONTENT-02: the live items addressed to the signed-in person, newest first. */
export const getMyLibrary = cache(async (): Promise<ContentList> => {
  const res = await api(`/content?lang=${await fieldLang()}`);
  if (!res.ok) throw new Error(`GET /content failed with ${res.status}`);
  return (await res.json()) as ContentList;
});
