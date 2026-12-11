"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import type { Lang } from "@tendline/i18n";
import { api } from "@/lib/api";
import { isLang, LANG_COOKIE } from "@/lib/lang";

/** VISIT-11: save the person's language with their preferences, and on this device. */
export async function setLanguage(lang: Lang): Promise<{ ok: boolean }> {
  if (!isLang(lang)) return { ok: false };
  const res = await api("/me/preferences", { method: "PATCH", body: JSON.stringify({ language: lang }) });
  if (!res.ok) return { ok: false };
  (await cookies()).set(LANG_COOKIE, lang, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax", httpOnly: true, secure: process.env.NODE_ENV === "production" });
  revalidatePath("/", "layout");
  return { ok: true };
}
