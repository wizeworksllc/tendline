// NAV-12: the language this person reads the staff app in. Their choice on
// this device (a cookie the language setting writes), else the choice saved
// with their preferences, else the agency's default.
import { cookies } from "next/headers";
import { cache } from "react";
import { staffFormat, staffWords, terms, type Lang } from "@tendline/i18n";
import { getBranding, getPreferences } from "./api";

export const LANG_COOKIE = "tl_lang";

export const isLang = (v: unknown): v is Lang => v === "en" || v === "es";

/** The language for this request. Read once per request. */
export const staffLang = cache(async (): Promise<Lang> => {
  const chosen = (await cookies()).get(LANG_COOKIE)?.value;
  if (isLang(chosen)) return chosen;
  const saved = (await getPreferences()).language;
  if (isLang(saved)) return saved;
  return (await getBranding())?.defaultLanguage ?? "en";
});

/**
 * Everything a server screen needs to speak the person's language: the app's
 * words (t), the value-list words (terms) and the formats (f).
 */
export const getWords = cache(async () => {
  const lang = await staffLang();
  return { lang, t: staffWords(lang), terms: terms(lang), f: staffFormat(lang) };
});
