import { cache } from "react";
import type { NotificationList } from "@tendline/contracts";
import { api } from "@/lib/api";

/** PLAT-04: the signed-in person's newest notices, and how many are unread. Fetched once per request. */
export const getNotifications = cache(async (): Promise<NotificationList> => {
  const res = await api("/me/notifications");
  if (!res.ok) throw new Error(`GET /me/notifications failed with ${res.status}`);
  return (await res.json()) as NotificationList;
});
