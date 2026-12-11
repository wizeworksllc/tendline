"use server";

import { revalidatePath } from "next/cache";
import { api } from "@/lib/api";

async function markRead(ids?: string[]) {
  const res = await api("/me/notifications/read", { method: "POST", body: JSON.stringify(ids ? { ids } : {}) });
  if (!res.ok) throw new Error(`POST /me/notifications/read failed with ${res.status}`);
}

/** PLAT-04: one notice is read once it is opened, and the sidebar count with it. */
export async function readNotice(id: string): Promise<void> {
  await markRead([id]);
  revalidatePath("/", "layout");
}

/** PLAT-04: every unread notice marked read, and the sidebar count with it. */
export async function readAllNotices(): Promise<void> {
  await markRead();
  revalidatePath("/", "layout");
}
