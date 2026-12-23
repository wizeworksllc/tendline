import { getWords } from "@/lib/lang";
import { ConversationsScreen } from "./screen";

export async function generateMetadata() {
  return { title: (await getWords()).t.chat.title };
}

/** MSG-01, MSG-03: the person's conversations, newest message first. */
export default async function ConversationsPage() {
  return <ConversationsScreen />;
}
