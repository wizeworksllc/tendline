import { cache } from "react";
import type { MessageListQuery, WebsiteMessage, WebsiteMessageList } from "@tendline/contracts";
import { api } from "@/lib/api";

/** WEB-16: one page of the messages from the website. The API audits the read. */
export async function listMessages(f: MessageListQuery): Promise<WebsiteMessageList> {
  const params = new URLSearchParams(Object.entries(f).filter(([, v]) => v) as [string, string][]);
  const res = await api(`/website-messages?${params}`);
  if (!res.ok) throw new Error(`GET /website-messages failed with ${res.status}`);
  return (await res.json()) as WebsiteMessageList;
}

/** One message, or null when it is gone. */
export const getMessage = cache(async (id: string): Promise<WebsiteMessage | null> => {
  const res = await api(`/website-messages/${encodeURIComponent(id)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GET /website-messages/:id failed with ${res.status}`);
  return (await res.json()) as WebsiteMessage;
});
