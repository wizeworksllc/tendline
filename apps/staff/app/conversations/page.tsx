import type { Metadata } from "next";
import { getWords } from "@/lib/lang";
import { ConversationsScreen } from "./screen";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.chat.title };
}

/** MSG-01, MSG-03: the person's conversations. One opens beside the list once chosen. */
export default async function ConversationsPage() {
  return <ConversationsScreen />;
}
