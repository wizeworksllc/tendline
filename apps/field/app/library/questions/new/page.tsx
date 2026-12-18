import { AppBar, PAGE } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { getWords } from "@/lib/lang";
import { AskForm } from "./ask-form";

export async function generateMetadata() {
  return { title: (await getWords()).t.questions.askTitle };
}

/** CONTENT-10: a question to the office from the consultant app. */
export default async function AskPage() {
  const { t } = await getWords();
  return (
    <>
      <AppBar start={<BackLink href="/library/questions" label={t.questions.backToQuestions} />} title={t.questions.askTitle} />
      <main className={`${PAGE} flex flex-1 flex-col gap-4 md:max-w-3xl md:gap-5`}>
        <AskForm />
      </main>
    </>
  );
}
