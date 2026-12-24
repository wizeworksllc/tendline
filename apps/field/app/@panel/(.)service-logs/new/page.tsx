import { AddLog } from "@/components/service-logs/add-log";

/** D-148, VISIT-30: Add service log over the page it was pressed on, which fills in what it knows. */
export default async function AddLogOverPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return <AddLog asked={await searchParams} back={null} />;
}
