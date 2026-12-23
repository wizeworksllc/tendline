"use client";

import { useState, useTransition } from "react";
import { Card, CardBody, Filter, FilterItem, useToast } from "@wizeworks/silicaui-react";
import { TITLE_FORMS, type TitleForm } from "@tendline/contracts";
import type { Lang } from "@tendline/i18n";
import { SettingsSection } from "@tendline/ui/settings-parts";
import { useWords } from "@/components/lang";
import { setLanguage, setTitleForm } from "../actions";
import { guardAppUpdated } from "@tendline/ui/app-updated";

/** Each language named in itself, so a person who can't read the current one still finds theirs. */
const NAMES: Record<Lang, string> = { en: "English", es: "Español" }; // slop-ok: language names in their own language, not words to translate

/** One look for every choice here: one per row on a phone, side by side from 640 px, always left aligned. */
const CHOICES = "flex-col items-stretch sm:flex-row sm:items-center";
const CHOICE = "min-h-11 justify-start px-4";

/** VISIT-11: English or Spanish for this person, on every device. D-132: it saves when picked; the whole app then reads in it. */
export function LanguageSetting() {
  const { lang, t } = useWords();
  const [value, setValue] = useState<Lang>(lang);
  const [pending, start] = useTransition();
  const toast = useToast();

  function choose(next: Lang) {
    if (next === value) return;
    const before = value;
    setValue(next);
    start(async () => {
      const result = await setLanguage(next).catch((e: unknown) => {
        guardAppUpdated(e);
        return { ok: false };
      });
      if (!result.ok) {
        setValue(before);
        toast.add({ title: t.me.languageFailed, type: "error" });
      }
    });
  }

  return (
    <SettingsSection id="language" title={t.me.language} lede={t.me.languageText}>
      <Card>
        <CardBody>
          <Filter
            color="primary"
            value={value}
            showReset={false}
            onValueChange={(v) => v && choose(v as Lang)}
            aria-label={t.me.language}
            aria-busy={pending}
            className={CHOICES}
          >
            {(Object.keys(NAMES) as Lang[]).map((l) => (
              <FilterItem key={l} value={l} lang={l} className={CHOICE}>
                {NAMES[l]}
              </FilterItem>
            ))}
          </Filter>
        </CardBody>
      </Card>
    </SettingsSection>
  );
}

/** STAFF-01: how the person's title reads in Spanish on the family portal. D-132: the choice saves at once and says so in a toast. */
export function TitleFormSetting({ saved }: { saved: TitleForm }) {
  const { t } = useWords();
  const [value, setValue] = useState<TitleForm>(saved);
  const [pending, start] = useTransition();
  const toast = useToast();

  function choose(next: TitleForm) {
    if (next === value) return;
    const before = value;
    setValue(next);
    start(async () => {
      const result = await setTitleForm(next).catch((e: unknown) => {
        guardAppUpdated(e);
        return { ok: false };
      });
      if (!result.ok) {
        setValue(before);
        toast.add({ title: t.me.titleFormFailed, type: "error" });
      } else {
        toast.add({ title: t.me.titleFormSaved, type: "success" });
      }
    });
  }

  return (
    <SettingsSection id="title-form" title={t.me.titleForm} lede={t.me.titleFormText}>
      <Card>
        <CardBody>
          <Filter
            color="primary"
            value={value}
            showReset={false}
            onValueChange={(v) => v && choose(v as TitleForm)}
            aria-label={t.me.titleForm}
            aria-busy={pending}
            className={CHOICES}
          >
            {TITLE_FORMS.map((f) => (
              <FilterItem key={f} value={f} lang="es" className={CHOICE}>
                {t.me.titleForms[f]}
              </FilterItem>
            ))}
          </Filter>
        </CardBody>
      </Card>
    </SettingsSection>
  );
}
