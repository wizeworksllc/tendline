"use client";

import { useEffect, useState } from "react";
import { Button, EmptyState } from "@wizeworks/silicaui-react";
import { portalWords, type Lang } from "@tendline/i18n";
import { CircleAlert } from "@tendline/ui/icons";
import { AppUpdated, isAppUpdated } from "@tendline/ui/app-updated";

/** A page that could not reach the API. The layout drew, so the page's language is on <html>. */
export default function PageError({ error, reset }: { error: Error; reset: () => void }) {
  // REL-02: a release reached the server while this page was open.
  if (isAppUpdated(error)) return <AppUpdated />;
  return <ApiError reset={reset} />;
}

function ApiError({ reset }: { reset: () => void }) {
  const [lang, setLang] = useState<Lang>("en");
  useEffect(() => setLang(document.documentElement.lang === "es" ? "es" : "en"), []);
  const t = portalWords(lang);
  return (
    <main className="grid flex-1 place-items-center px-5 py-16">
      <EmptyState icon={<CircleAlert aria-hidden />} title={t.errorTitle} description={t.errorBody} actions={<Button color="primary" onClick={reset}>{t.tryAgain}</Button>} />
    </main>
  );
}
