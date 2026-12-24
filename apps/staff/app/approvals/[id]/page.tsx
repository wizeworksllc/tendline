import { redirect } from "next/navigation";
import { openLogHref } from "@/lib/service-logs";

/** D-148: a service log's own address, from a bookmark or a notice: the log over the list. From a page in the app it opens over that page. */
export default async function ServiceLogPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ view?: string }> }) {
  const [{ id }, { view }] = await Promise.all([params, searchParams]);
  redirect(openLogHref(id, { ...(view ? { view } : {}), listed: true }));
}
