// VISIT-11: the language this consultant reads the app in. Their choice on
// this device (a cookie the language setting writes), else the choice saved
// with their preferences on another device, else the agency's default.
import { cookies } from "next/headers";
import { cache } from "react";
import { fieldFormat, fieldWords, terms, type Lang } from "@tendline/i18n";
import type { MyPreferences } from "@tendline/contracts";
import { apiRaw, getBranding } from "./api";

export const LANG_COOKIE = "tl_lang";

export const isLang = (v: unknown): v is Lang => v === "en" || v === "es";

/** The language for this request. Read once per request. */
export const fieldLang = cache(async (): Promise<Lang> => {
  const chosen = (await cookies()).get(LANG_COOKIE)?.value;
  if (isLang(chosen)) return chosen;
  const res = await apiRaw("/me/preferences").catch(() => null);
  if (res?.ok) {
    const saved = ((await res.json()) as MyPreferences).language;
    if (isLang(saved)) return saved;
  }
  return (await getBranding())?.defaultLanguage ?? "en";
});

/**
 * Everything a server screen needs to speak the person's language: the app's
 * words (t), the value-list words (terms) and the formats (f).
 */
export const getWords = cache(async () => {
  const lang = await fieldLang();
  return { lang, t: fieldWords(lang), terms: terms(lang), f: fieldFormat(lang) };
});
