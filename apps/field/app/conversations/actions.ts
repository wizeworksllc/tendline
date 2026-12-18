"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ApiError, ConversationList } from "@tendline/contracts";
import { api } from "@/lib/api";

type State = { error: string } | null;
const why = async (res: Response) => ((await res.json().catch(() => null)) as ApiError | null)?.error?.message ?? null;

/** MSG-01: one person opens (or reopens) one to one; more, or a name, starts a group. Opens it. */
export async function startConversation(_prev: State, form: FormData): Promise<State> {
  const staffIds = form.getAll("staffIds").map(String).filter(Boolean);
  const name = String(form.get("name") ?? "").trim();
  const res = await api("/conversations", { method: "POST", body: JSON.stringify({ staffIds, ...(name ? { name } : {}) }) });
  if (!res.ok) return { error: (await why(res)) ?? `POST /conversations failed with ${res.status}` };
  const { id } = (await res.json()) as { id: string };
  revalidatePath("/conversations", "layout");
  redirect(`/conversations/${id}`);
}

/** MSG-01: a message. The page shows it once sent. */
export async function sendMessage(id: string, _prev: State, form: FormData): Promise<State> {
  const body = String(form.get("body") ?? "").trim();
  const res = await api(`/conversations/${encodeURIComponent(id)}/messages`, { method: "POST", body: JSON.stringify({ body }) });
  if (!res.ok) return { error: (await why(res)) ?? `POST /conversations/:id/messages failed with ${res.status}` };
  revalidatePath(`/conversations/${id}`);
  return null;
}

/** MSG-03: the sender takes a message back within 5 minutes. Returns why it was refused. */
export async function takeBack(id: string, messageId: string): Promise<string | null> {
  const res = await api(`/conversations/${encodeURIComponent(id)}/messages/${encodeURIComponent(messageId)}`, { method: "DELETE" });
  if (!res.ok) return (await why(res)) ?? `DELETE failed with ${res.status}`;
  revalidatePath(`/conversations/${id}`);
  return null;
}

/** MSG-01: leave a group. Back to the list. */
export async function leaveGroup(id: string): Promise<string | null> {
  const res = await api(`/conversations/${encodeURIComponent(id)}/leave`, { method: "POST", body: "{}" });
  if (!res.ok) return (await why(res)) ?? `POST /conversations/:id/leave failed with ${res.status}`;
  revalidatePath("/conversations", "layout");
  redirect("/conversations");
}

/** Unread messages in one conversation, so an open one refreshes only when something new came. */
export async function unreadIn(id: string): Promise<number> {
  const res = await api("/conversations").catch(() => null);
  if (!res?.ok) return 0;
  return ((await res.json()) as ConversationList).items.find((c) => c.id === id)?.unread ?? 0;
}
