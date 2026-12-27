"use client";

import { createContext, use, type ReactNode } from "react";
import type { Lang } from "@tendline/i18n";

const LangContext = createContext<Lang>("en");

/** PORTAL-05: the reader's language, which only the server knows (a cookie, their record or the agency), for the parts that take none. */
export function LangProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  return <LangContext value={lang}>{children}</LangContext>;
}
export const useLang = () => use(LangContext);
