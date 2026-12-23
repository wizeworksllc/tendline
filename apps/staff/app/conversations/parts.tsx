"use client";

import { useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ConversationList, NewMessagesWatch, type ConversationListWords, type ConversationRow } from "@tendline/ui/messages";
import { unreadIn } from "./actions";

/** MSG-01, MSG-03: the shared list, opening each conversation beside it. */
export function List({ rows, chosenId, words }: { rows: ConversationRow[]; chosenId: string | null; words: ConversationListWords }) {
  return <ConversationList rows={rows} chosenId={chosenId} href={(id) => `/conversations/${id}`} words={words} link={Link} />;
}

/** Shows new messages in the open conversation when some came. */
export function Watch({ id }: { id: string }) {
  const router = useRouter();
  const unread = useCallback(() => unreadIn(id), [id]);
  const refresh = useCallback(() => router.refresh(), [router]);
  return <NewMessagesWatch unread={unread} refresh={refresh} />;
}
