import type { Metadata } from "next";
import { SettingsSection } from "@/components/settings/section";
import { YouPage } from "@/components/settings/you-page";
import { getWords } from "@/lib/lang";
import { getPreferences } from "@/lib/api";
import { LanguageSetting, TitleFormSetting } from "./language-setting";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.language.title };
}

/** NAV-12: English or Spanish for this person, on every device. */
export default async function LanguageSettingsPage() {
  const [{ t }, prefs] = await Promise.all([getWords(), getPreferences()]);
  return (
    <YouPage title={t.language.title} description={t.language.lede}>
      <SettingsSection id="language" title={t.language.title} hideTitle>
        <LanguageSetting />
      </SettingsSection>
      <SettingsSection id="title-form" title={t.language.titleForm} lede={t.language.titleFormLede}>
        <TitleFormSetting saved={prefs.titleForm} />
      </SettingsSection>
    </YouPage>
  );
}
