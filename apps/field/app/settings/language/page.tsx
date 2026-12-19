import { AppBar, PAGE } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { getWords } from "@/lib/lang";
import { getTitleForm } from "../actions";
import { LanguageSetting, TitleFormSetting } from "./language-setting";

export async function generateMetadata() {
  return { title: (await getWords()).t.settings.language };
}

/** VISIT-11, STAFF-01: the app's language, and how the person's title reads in Spanish on the family portal. Each choice saves at once. */
export default async function LanguagePage() {
  const [titleForm, { t }] = await Promise.all([getTitleForm(), getWords()]);
  return (
    <>
      <AppBar start={<BackLink href="/settings" label={t.settings.back} />} title={t.settings.language} />
      <main className={`${PAGE} flex flex-col gap-4 pb-28 md:max-w-3xl md:gap-5 lg:pb-12`}>
        <LanguageSetting />
        <TitleFormSetting saved={titleForm} />
      </main>
    </>
  );
}
