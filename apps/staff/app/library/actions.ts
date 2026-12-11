"use server";

import { revalidatePath } from "next/cache";
import type { ApiError, ContentInput, ContentPublishInput, ContentReach, ContentSaved, LocalTime } from "@tendline/contracts";
import { api } from "@/lib/api";
import { getReach } from "./data";

const BASE = "/library";

export type SaveResult = { ok: true; saved: ContentSaved } | { ok: false; error: string };
export type DoneResult = { ok: true } | { ok: false; error: string };

async function errorOf(res: Response, what: string): Promise<string> {
  if (res.status === 400 || res.status === 403 || res.status === 409) {
    const body = (await res.json().catch(() => null)) as ApiError | null;
    if (body) return body.error.message;
  }
  throw new Error(`${what} failed with ${res.status}`);
}

/** CONTENT-05: save the editor. A new item is made on its first save; changed words add a version. */
export async function saveContent(id: string | null, input: ContentInput): Promise<SaveResult> {
  const res = await api(id ? `/content/${encodeURIComponent(id)}` : "/content", { method: id ? "PUT" : "POST", body: JSON.stringify(input) });
  if (!res.ok) return { ok: false, error: await errorOf(res, id ? "PUT /content/:id" : "POST /content") };
  revalidatePath(BASE, "layout");
  return { ok: true, saved: (await res.json()) as ContentSaved };
}

/** Publish the latest version now, or at a time on the reader's clock. */
export async function publishContent(id: string, at: LocalTime | null): Promise<DoneResult> {
  const body: ContentPublishInput = { at };
  const res = await api(`/content/${encodeURIComponent(id)}/publish`, { method: "POST", body: JSON.stringify(body) });
  if (!res.ok) return { ok: false, error: await errorOf(res, "POST /content/:id/publish") };
  revalidatePath(BASE, "layout");
  revalidatePath("/today");
  return { ok: true };
}

/** Take an item down. It stays in the list, marked as taken down. */
export async function archiveContent(id: string): Promise<DoneResult> {
  const res = await api(`/content/${encodeURIComponent(id)}/archive`, { method: "POST" });
  if (!res.ok) return { ok: false, error: await errorOf(res, "POST /content/:id/archive") };
  revalidatePath(BASE, "layout");
  revalidatePath("/today");
  return { ok: true };
}

/** CONTENT-04: the reader confirms the version they read. */
export async function confirmContent(id: string): Promise<DoneResult> {
  const res = await api(`/content/${encodeURIComponent(id)}/confirm`, { method: "POST" });
  if (!res.ok) return { ok: false, error: await errorOf(res, "POST /content/:id/confirm") };
  revalidatePath(BASE, "layout");
  revalidatePath("/today");
  return { ok: true };
}

/** One reminder per item, to everyone who has not confirmed. */
export async function remindContent(id: string): Promise<DoneResult> {
  const res = await api(`/content/${encodeURIComponent(id)}/remind`, { method: "POST" });
  if (!res.ok) return { ok: false, error: await errorOf(res, "POST /content/:id/remind") };
  revalidatePath(BASE, "layout");
  return { ok: true };
}

/** The editor's "N people will see this", as the audience changes. */
export async function reachOf(audience: string[], regions: string[]): Promise<ContentReach> {
  return getReach(audience, regions);
}
