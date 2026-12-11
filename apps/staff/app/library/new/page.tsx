import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getWords } from "@/lib/lang";
import { listContent } from "../data";
import { EditorPage } from "../editor-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: `${t.office.library.editor.newTitle} · ${t.office.library.title}` };
}

/** CONTENT-05: a new announcement or library article. Only people who publish get here. */
export default async function NewContentPage() {
  if (!(await listContent("draft", undefined)).canPublish) notFound();
  return <EditorPage draft={null} />;
}
