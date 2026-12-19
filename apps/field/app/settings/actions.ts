"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import type { Lang } from "@tendline/i18n";
import { TITLE_FORMS, type MyPreferences, type TitleForm } from "@tendline/contracts";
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

/** STAFF-01: how the person's own title reads in Spanish on the family portal. */
export async function setTitleForm(form: TitleForm): Promise<{ ok: boolean }> {
  if (!TITLE_FORMS.includes(form)) return { ok: false };
  const res = await api("/me/preferences", { method: "PATCH", body: JSON.stringify({ titleForm: form }) });
  if (!res.ok) return { ok: false };
  revalidatePath("/settings/language");
  return { ok: true };
}

/** The person's Spanish title form; neutral when the API can't answer. */
export async function getTitleForm(): Promise<TitleForm> {
  // slop-ok: the settings page must load when the API is down; the choice shows neutral until it answers.
  try {
    const res = await api("/me/preferences");
    return res.ok ? ((await res.json()) as MyPreferences).titleForm : "neutral";
  } catch {
    return "neutral";
  }
}
