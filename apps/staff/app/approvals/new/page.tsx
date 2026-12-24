import { redirect } from "next/navigation";
import { LOGS } from "@/lib/service-logs";

/** D-148: Add service log's own address: the form over the list. From a page in the app it opens over that page. */
export default async function AddServiceLogPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const start = new URLSearchParams(Object.entries(await searchParams).filter(([, v]) => v) as [string, string][]);
  redirect(`${LOGS}?${new URLSearchParams({ add: start.toString() })}`);
}
