import type { Metadata } from "next";
import { getWords } from "@/lib/lang";
import { AddLog } from "../add-log";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.serviceLogs.add };
}

/** D-152, VISIT-30: Add service log over the page it was pressed on, which fills in what it knows. */
export default async function AddServiceLogPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return <AddLog asked={await searchParams} />;
}
