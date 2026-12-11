import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getWords } from "@/lib/lang";
import { getDraft } from "../../data";
import { EditorPage } from "../../editor-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: `${t.office.library.editor.edit} · ${t.office.library.title}` };
}

/** CONTENT-05: the latest saved words in both languages, and the versions. */
export default async function EditContentPage({ params }: { params: Promise<{ id: string }> }) {
  const draft = await getDraft((await params).id);
  if (!draft || draft.status === "archived") notFound();
  return <EditorPage draft={draft} />;
}
