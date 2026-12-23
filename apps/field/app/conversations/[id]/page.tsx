import { getWords } from "@/lib/lang";
import { ConversationsScreen } from "../screen";

export async function generateMetadata() {
  return { title: (await getWords()).t.chat.title };
}

/** MSG-01 to MSG-03: one conversation; ?before= shows older messages, ?people=1 a group's people. */
export default async function ConversationPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ before?: string; people?: string }> }) {
  const [{ id }, { before, people }] = await Promise.all([params, searchParams]);
  return <ConversationsScreen chosenId={id} before={before} people={people === "1"} />;
}
