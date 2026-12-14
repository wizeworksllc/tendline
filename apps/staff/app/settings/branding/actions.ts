"use server";

import { TERM_KEYS } from "@tendline/i18n";
import type { FormState } from "@/lib/form-state";
import { getWords } from "@/lib/lang";
import { submit } from "@/lib/submit";

const text = (form: FormData, name: string) => String(form.get(name) ?? "");

/** TEN-03: the short name, support contact and the privacy and terms pages. */
export async function updateContact(prev: FormState, form: FormData): Promise<FormState> {
  const body = {
    shortName: text(form, "shortName"),
    supportEmail: text(form, "supportEmail"),
    supportPhone: text(form, "supportPhone"),
    privacyUrl: text(form, "privacyUrl"),
    termsUrl: text(form, "termsUrl"),
  };
  const fields = { CRISIS_LINE_SAME: { field: "supportPhone", message: (await getWords()).t.settings.general.phoneIsCrisis } };
  return (await submit(prev, form, { path: "/settings/branding/contact", method: "PATCH", body, refresh: "/settings/branding", fields })).state;
}

/** TEN-03: the primary and accent colours. */
export async function updateColors(prev: FormState, form: FormData): Promise<FormState> {
  const body = { primary: text(form, "primary"), accent: form.get("accentDefault") === "yes" ? "" : text(form, "accent") };
  return (await submit(prev, form, { path: "/settings/branding/colors", method: "PATCH", body, refresh: "/settings/branding" })).state;
}

/** PLAT-01, TEN-03 (D-60): the sign-in pages' logo height and the line beside the form. */
export async function updateSignIn(prev: FormState, form: FormData): Promise<FormState> {
  const body = { logoHeight: text(form, "logoHeight").trim() || null, line: { en: text(form, "lineEn"), es: text(form, "lineEs") } };
  return (await submit(prev, form, { path: "/settings/branding/sign-in", method: "PATCH", body, refresh: "/settings/branding" })).state;
}

/** TEN-04: the agency's own names for sidebar pages. */
export async function updateWords(prev: FormState, form: FormData): Promise<FormState> {
  const words = Object.fromEntries(TERM_KEYS.map((k) => [k, { en: text(form, `${k}.en`), es: text(form, `${k}.es`) }]));
  return (await submit(prev, form, { path: "/settings/branding/words", method: "PUT", body: { words }, refresh: "/settings/branding" })).state;
}
