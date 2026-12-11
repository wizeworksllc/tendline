"use client";

import { useEffect, useState } from "react";
import { Button, EmptyState } from "@wizeworks/silicaui-react";
import { portalWords, type Lang } from "@tendline/i18n";
import { CircleAlert } from "@tendline/ui/icons";

/** A page that could not reach the API. The layout drew, so the page's language is on <html>. */
export default function PageError({ reset }: { error: Error; reset: () => void }) {
  const [lang, setLang] = useState<Lang>("en");
  useEffect(() => setLang(document.documentElement.lang === "es" ? "es" : "en"), []);
  const t = portalWords(lang);
  return (
    <main className="grid flex-1 place-items-center px-5 py-16">
      <EmptyState icon={<CircleAlert aria-hidden />} title={t.errorTitle} description={t.errorBody} actions={<Button color="primary" onClick={reset}>{t.tryAgain}</Button>} />
    </main>
  );
}
