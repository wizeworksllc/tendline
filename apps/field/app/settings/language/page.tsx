import { SettingsPage } from "@/components/settings-page";
import { getWords } from "@/lib/lang";
import { getTitleForm } from "../actions";
import { LanguageSetting, TitleFormSetting } from "./language-setting";

export async function generateMetadata() {
  return { title: (await getWords()).t.settings.language };
}

/**
 * VISIT-11, STAFF-01: the app's language, and how the person's title reads in Spanish on the family portal.
 * D-132: two sections of choices; each saves as soon as it is picked, with no Save button.
 */
export default async function LanguagePage() {
  const [titleForm, { t }] = await Promise.all([getTitleForm(), getWords()]);
  return (
    <SettingsPage current="language" title={t.settings.language} lede={t.settings.languageText}>
      <LanguageSetting />
      <TitleFormSetting saved={titleForm} />
    </SettingsPage>
  );
}
