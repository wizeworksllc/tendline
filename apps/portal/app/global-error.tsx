"use client";

import { useEffect, useState } from "react";
import { Button, EmptyState } from "@wizeworks/silicaui-react";
import { portalWords, type Lang } from "@tendline/i18n";
import { CircleAlert } from "@tendline/ui/icons";
import { AppUpdated, isAppUpdated } from "@tendline/ui/app-updated";
import "./globals.css";

/**
 * The layout itself failed: the agency's brand could not load. No brand and no
 * saved language here, so the browser's language picks the words.
 */
export default function GlobalError({ error, reset }: { error: Error; reset: () => void }) {
  // REL-02: a release reached the server while this page was open.
  if (isAppUpdated(error)) return (
      <html>
        <body className="font-sans text-base-content antialiased">
          <AppUpdated full />
        </body>
      </html>
    );
  return <BrandError reset={reset} />;
}

function BrandError({ reset }: { reset: () => void }) {
  const [lang, setLang] = useState<Lang>("en");
  useEffect(() => setLang(navigator.language.startsWith("es") ? "es" : "en"), []);
  const t = portalWords(lang);
  return (
    <html lang={lang}>
      <body className="font-sans text-base-content antialiased">
        <main className="grid min-h-dvh place-items-center bg-base-200 px-5 py-16">
          <EmptyState icon={<CircleAlert aria-hidden />} title={t.errorTitle} description={t.errorBody} actions={<Button color="primary" onClick={reset}>{t.tryAgain}</Button>} />
        </main>
      </body>
    </html>
  );
}
