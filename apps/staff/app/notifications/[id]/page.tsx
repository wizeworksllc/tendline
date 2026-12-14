import { redirect } from "next/navigation";
import { api } from "@/lib/api";
import { getNotifications } from "../data";

/**
 * PLAT-04: the button in a notice email. The link carries the notice's own id,
 * never the record's, so it says nothing about a client; here, signed in, the
 * notice is marked read and the record it is about opens. A notice that is
 * gone, or a record the person can no longer see, opens the Notices page.
 */
export default async function OpenNotice({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const n = (await getNotifications()).items.find((i) => i.id === id);
  if (!n || n.subject === null) redirect("/notifications");
  // Best effort: a notice that cannot be marked read still opens its record.
  if (!n.read) await api("/me/notifications/read", { method: "POST", body: JSON.stringify({ ids: [id] }) }).catch(() => null);
  redirect(n.href);
}
