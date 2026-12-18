import type { Metadata } from "next";
import { getWords } from "@/lib/lang";
import { ConversationsScreen } from "../screen";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.chat.title };
}

/**
 * MSG-01 to MSG-03: one conversation beside the list; ?before= shows older messages. A notice about a
 * message opens here; the address holds only the conversation's id.
 */
export default async function ConversationPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ before?: string }> }) {
  const [{ id }, { before }] = await Promise.all([params, searchParams]);
  return <ConversationsScreen chosenId={id} before={before} />;
}
