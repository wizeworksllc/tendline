import { PageModal } from "@/components/page-modal";
import { getWords } from "@/lib/lang";
import { AskForm } from "./ask-form";

export async function generateMetadata() {
  return { title: (await getWords()).t.questions.askTitle };
}

/** CONTENT-10, D-152: a question to the office from the consultant app, in a modal. */
export default async function AskPage() {
  const { t } = await getWords();
  const w = t.questions;
  return (
    <PageModal back="/library/questions" title={w.askTitle} size="short">
      <AskForm />
    </PageModal>
  );
}
