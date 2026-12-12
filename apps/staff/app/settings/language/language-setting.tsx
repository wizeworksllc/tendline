"use client";

import { useState, useTransition } from "react";
import { Alert, Card, CardBody, Filter, FilterItem } from "@wizeworks/silicaui-react";
import type { Lang } from "@tendline/i18n";
import { useWords } from "@/components/lang";
import { setLanguage } from "@/app/me-actions";

/** Each language named in itself, so a person who can't read the current one still finds theirs. */
const NAMES: Record<Lang, string> = { en: "English", es: "Español" }; // slop-ok: language names in their own language, not words to translate

/** NAV-12: the choice saves at once; the page redraws in the new language. */
export function LanguageSetting() {
  const { lang, t } = useWords();
  const [value, setValue] = useState<Lang>(lang);
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);

  function choose(next: Lang) {
    if (next === value) return;
    const before = value;
    setValue(next);
    setFailed(false);
    start(async () => {
      const result = await setLanguage(next).catch(() => ({ ok: false }));
      if (!result.ok) {
        setValue(before);
        // An error that blocks the choice belongs beside it, not in a toast.
        setFailed(true);
      }
    });
  }

  return (
    <Card>
      <CardBody className="gap-4">
        <Filter
          color="primary"
          value={value}
          showReset={false}
          onValueChange={(v) => v && choose(v as Lang)}
          aria-label={t.language.title}
          aria-busy={pending}
          className="w-full sm:w-auto"
        >
          {(Object.keys(NAMES) as Lang[]).map((l) => (
            <FilterItem key={l} value={l} lang={l} className="min-h-11 flex-1 px-6 sm:flex-none">
              {NAMES[l]}
            </FilterItem>
          ))}
        </Filter>
        {failed && <Alert role="alert" color="error" variant="soft">{t.language.failed}</Alert>}
      </CardBody>
    </Card>
  );
}
