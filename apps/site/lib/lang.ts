// The site's language: the visitor's choice (a cookie set by /language), else
// the agency's default. Words come from @tendline/i18n.
import { cookies } from "next/headers";
import { siteWords, terms, type Lang } from "@tendline/i18n";
import { getBranding } from "./api";

export const LANG_COOKIE = "site_lang";

export async function siteLang(): Promise<Lang> {
  const chosen = (await cookies()).get(LANG_COOKIE)?.value;
  if (chosen === "en" || chosen === "es") return chosen;
  return (await getBranding())?.defaultLanguage ?? "en";
}

/** The page words and the shared value-list words, in the visitor's language. */
export async function words() {
  const lang = await siteLang();
  return { lang, t: siteWords(lang), terms: terms(lang) };
}
