import { redirect } from "next/navigation";
import { serviceLogsHref } from "@/lib/service-logs";

/** D-148: a service log's own address, from a notice or a bookmark: the log over the list. From a page in the app it opens over that page. */
export default async function ServiceLogPage({ params }: { params: Promise<{ id: string }> }) {
  redirect(serviceLogsHref("all", { open: (await params).id }));
}
