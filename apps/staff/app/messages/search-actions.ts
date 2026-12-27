"use server";

import type { MessageListQuery, WebsiteMessageList } from "@tendline/contracts";
import { api } from "@/lib/api";

/** WEB-16: the messages that hold the words typed. They go in the request's body, never in an address. */
export async function findMessages(f: MessageListQuery & { q: string }): Promise<WebsiteMessageList> {
  const res = await api("/website-messages/search", { method: "POST", body: JSON.stringify(f) });
  if (!res.ok) throw new Error(`POST /website-messages/search failed with ${res.status}`);
  return (await res.json()) as WebsiteMessageList;
}
