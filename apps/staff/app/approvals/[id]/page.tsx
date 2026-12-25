import type { Metadata } from "next";
import { getWords } from "@/lib/lang";
import { OpenLog } from "../open-log";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.visits.approvals.title };
}

/** D-152: one service log, beside the page it was opened from, or beside the list by its own address. */
export default async function ServiceLogPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ view?: string }> }) {
  const [{ id }, { view }] = await Promise.all([params, searchParams]);
  return <OpenLog id={id} view={view} />;
}
