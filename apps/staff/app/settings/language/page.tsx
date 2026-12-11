import type { Metadata } from "next";
import { SettingsPage } from "@/components/settings/settings-page";
import { getWords } from "@/lib/lang";
import { LanguageSetting } from "./language-setting";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.language.title };
}

/** NAV-12: English or Spanish for this person, on every device. */
export default async function LanguageSettingsPage() {
  const { t } = await getWords();
  return (
    <SettingsPage title={t.language.title} description={t.language.lede}>
      <LanguageSetting />
    </SettingsPage>
  );
}
