"use server";

// The signed-in person's own sidebar (NAV-05, NAV-08). Nothing here changes
// anyone else's data.
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import type { Lang } from "@tendline/i18n";
import { TITLE_FORMS, type TitleForm } from "@tendline/contracts";
import type { FormState } from "@/lib/form-state";
import { isLang, LANG_COOKIE } from "@/lib/lang";
import { api } from "@/lib/api";
import { submit } from "@/lib/submit";

/** NAV-12: save the person's language with their preferences, and on this device. */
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

/** NAV-05: keep the collapse choice so it follows the person to other devices. The cookie already holds it here. */
export async function saveCollapsed(collapsed: boolean): Promise<void> {
  await api("/me/preferences", { method: "PATCH", body: JSON.stringify({ sidebarCollapsed: collapsed }) });
}

/** NAV-08: show or hide the pinned clients section. The form's "on" field says which. */
export async function setShowPinned(prev: FormState, form: FormData): Promise<FormState> {
  return (await submit(prev, form, { path: "/me/preferences", method: "PATCH", body: { showPinned: form.get("on") === "true" }, refresh: "/" })).state;
}

/** NAV-08: pin a client to the sidebar. */
export async function pinClient(clientId: string, prev: FormState, form: FormData): Promise<FormState> {
  return (await submit(prev, form, { path: `/me/pins/${encodeURIComponent(clientId)}`, method: "PUT", refresh: "/" })).state;
}

/** NAV-08: take a client off the sidebar. */
export async function unpinClient(clientId: string, prev: FormState, form: FormData): Promise<FormState> {
  return (await submit(prev, form, { path: `/me/pins/${encodeURIComponent(clientId)}`, method: "DELETE", refresh: "/" })).state;
}
