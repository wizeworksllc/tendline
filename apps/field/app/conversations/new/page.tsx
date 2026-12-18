import { AppBar, PAGE } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { getWords } from "@/lib/lang";
import { messagePeople } from "../data";
import { StartForm } from "./start-form";

export async function generateMetadata() {
  return { title: (await getWords()).t.chat.startTitle };
}

/** MSG-01: write to one colleague, or start a named group. */
export default async function StartPage() {
  const [{ people }, { t }] = await Promise.all([messagePeople(), getWords()]);
  return (
    <>
      <AppBar start={<BackLink href="/conversations" label={t.chat.back} />} title={t.chat.startTitle} />
      <main className={`${PAGE} flex flex-1 flex-col gap-4 md:max-w-3xl md:gap-5`}>
        <StartForm people={people.map((p) => ({ value: p.id, label: p.name }))} />
      </main>
    </>
  );
}
