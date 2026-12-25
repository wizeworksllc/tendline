import { AddLog } from "@/components/service-logs/add-log";
import { getWords } from "@/lib/lang";

export async function generateMetadata() {
  return { title: (await getWords()).t.serviceLogs.add };
}

/** VISIT-30, D-152: Add service log over the page it was pressed on, which fills in what it knows. */
export default async function AddServiceLogPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return <AddLog asked={await searchParams} />;
}
