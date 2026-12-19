import { cache } from "react";
import type { Conversation, ConversationList, MessagePeople } from "@tendline/contracts";
import { api } from "@/lib/api";

/** MSG-01: the person's conversations, newest message first. No message's words. */
export const listConversations = cache(async (): Promise<ConversationList> => {
  const res = await api("/conversations");
  if (!res.ok) throw new Error(`GET /conversations failed with ${res.status}`);
  return (await res.json()) as ConversationList;
});

/** One conversation and its newest messages (or those before a message), or null when it is not theirs. Opening it is audited. */
export const getConversation = cache(async (id: string, before?: string): Promise<Conversation | null> => {
  const res = await api(`/conversations/${encodeURIComponent(id)}${before ? `?before=${encodeURIComponent(before)}` : ""}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GET /conversations/:id failed with ${res.status}`);
  return (await res.json()) as Conversation;
});

/** Who they can write to. */
export async function messagePeople(): Promise<MessagePeople> {
  const res = await api("/conversations/people");
  if (!res.ok) throw new Error(`GET /conversations/people failed with ${res.status}`);
  return (await res.json()) as MessagePeople;
}
