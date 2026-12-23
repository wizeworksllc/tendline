import { FormColumn, FormPage } from "@/components/record-parts";
import { getWords } from "@/lib/lang";
import { messagePeople } from "../data";
import { StartForm } from "./start-form";

export async function generateMetadata() {
  return { title: (await getWords()).t.chat.startTitle };
}

/** MSG-01, D-131: write to one colleague, or start a named group, on a form page. */
export default async function StartPage() {
  const [{ people }, { t }] = await Promise.all([messagePeople(), getWords()]);
  const w = t.chat;
  return (
    <FormPage crumbs={[{ label: w.title, href: "/conversations" }, { label: w.startTitle }]} title={w.startTitle} lede={w.startText}>
      <FormColumn>
        <StartForm people={people.map((p) => ({ value: p.id, label: p.name }))} />
      </FormColumn>
    </FormPage>
  );
}
