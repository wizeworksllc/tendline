"use client";

import { createContext, useContext } from "react";
import { staffFormat, staffWords, terms, type Lang } from "@tendline/i18n";

const LangContext = createContext<Lang>("en");

/** NAV-12: the person's language, for every client part of a screen. Set once in the root layout. */
export function LangProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  return <LangContext.Provider value={lang}>{children}</LangContext.Provider>;
}

/** The app's words (t), value-list words (terms) and formats (f) in the person's language. */
export function useWords() {
  const lang = useContext(LangContext);
  return { lang, t: staffWords(lang), terms: terms(lang), f: staffFormat(lang) };
}
