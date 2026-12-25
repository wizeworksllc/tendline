import { PageModal } from "@/components/page-modal";
import { getWords } from "@/lib/lang";
import { messagePeople } from "../data";
import { StartForm } from "./start-form";

export async function generateMetadata() {
  return { title: (await getWords()).t.chat.startTitle };
}

/** MSG-01, D-152: write to one colleague, or start a named group, in a modal. */
export default async function StartPage() {
  const [{ people }, { t }] = await Promise.all([messagePeople(), getWords()]);
  const w = t.chat;
  return (
    <PageModal back="/conversations" title={w.startTitle} sub={w.startText} size="short">
      <StartForm people={people.map((p) => ({ value: p.id, label: p.name }))} />
    </PageModal>
  );
}
