import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDraft } from "../../data";
import { EditorPage } from "../../editor-page";

export const metadata: Metadata = { title: "Edit · News and library" };

/** CONTENT-05: the latest saved words in both languages, and the versions. */
export default async function EditContentPage({ params }: { params: Promise<{ id: string }> }) {
  const draft = await getDraft((await params).id);
  if (!draft || draft.status === "archived") notFound();
  return <EditorPage draft={draft} />;
}
