import { redirect } from "next/navigation";
import { api } from "@/lib/api";
import { getNotifications } from "../data";
import { fieldHref } from "../href";

/**
 * PLAT-04: the button in a notice email. The link carries the notice's own id,
 * never the record's; here, signed in, the notice is marked read and what it
 * is about opens. A notice that only informs opens the Notices page.
 */
export default async function OpenNotice({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const n = (await getNotifications()).items.find((i) => i.id === id);
  const href = n ? fieldHref(n) : null;
  if (!n || !href) redirect("/notifications");
  if (!n.read) await api("/me/notifications/read", { method: "POST", body: JSON.stringify({ ids: [id] }) }).catch(() => null);
  redirect(href);
}
