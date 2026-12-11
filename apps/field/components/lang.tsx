"use client";

import { createContext, useContext } from "react";
import { fieldFormat, fieldWords, terms, type Lang } from "@tendline/i18n";

const LangContext = createContext<Lang>("en");

/** VISIT-11: the person's language, for every client part of a screen. Set once in the root layout. */
export function LangProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  return <LangContext.Provider value={lang}>{children}</LangContext.Provider>;
}

/** The app's words (t), value-list words (terms) and formats (f) in the person's language. */
export function useWords() {
  const lang = useContext(LangContext);
  return { lang, t: fieldWords(lang), terms: terms(lang), f: fieldFormat(lang) };
}
