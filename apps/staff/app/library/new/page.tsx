import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { listContent } from "../data";
import { EditorPage } from "../editor-page";

export const metadata: Metadata = { title: "New item · News and library" };

/** CONTENT-05: a new announcement or library article. Only people who publish get here. */
export default async function NewContentPage() {
  if (!(await listContent("draft", undefined)).canPublish) notFound();
  return <EditorPage draft={null} />;
}
