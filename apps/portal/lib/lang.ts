// The portal's language (PORTAL-05): the person's choice (a cookie set by
// /language), else the language on their contact record, else the agency's
// default. Words come from @tendline/i18n.
import { cookies } from "next/headers";
import { cache } from "react";
import { portalWords, terms, type Lang } from "@tendline/i18n";
import type { PortalMe } from "@tendline/contracts";
import { getBranding } from "./api";

import { LANG_COOKIE } from "./lang-cookie";

export { LANG_COOKIE };

/** The language for this request. Pass the signed-in person when there is one. */
export const portalLang = cache(async (me?: PortalMe | null): Promise<Lang> => {
  const chosen = (await cookies()).get(LANG_COOKIE)?.value;
  if (chosen === "en" || chosen === "es") return chosen;
  if (me?.language) return me.language;
  return (await getBranding())?.defaultLanguage ?? "en";
});

/** The page words and the shared value-list words, in the person's language. */
export async function words(me?: PortalMe | null) {
  const lang = await portalLang(me);
  return { lang, t: portalWords(lang), terms: terms(lang) };
}
