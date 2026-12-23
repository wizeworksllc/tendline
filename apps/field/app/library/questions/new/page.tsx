import { FormColumn, FormPage } from "@/components/record-parts";
import { getWords } from "@/lib/lang";
import { AskForm } from "./ask-form";

export async function generateMetadata() {
  return { title: (await getWords()).t.questions.askTitle };
}

/** CONTENT-10, D-131: a question to the office from the consultant app, on a form page. */
export default async function AskPage() {
  const { t } = await getWords();
  const w = t.questions;
  return (
    <FormPage crumbs={[{ label: w.title, href: "/library/questions" }, { label: w.askTitle }]} title={w.askTitle}>
      <FormColumn>
        <AskForm />
      </FormColumn>
    </FormPage>
  );
}
