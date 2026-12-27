import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RecordLogs, type Asked } from "@/components/record-lists/record-lists";
import { getWords } from "@/lib/lang";
import { staffTab } from "../../../tabs";
import { staffFrame } from "../../frame";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.records.tab["service-logs"] };
}

/** VISIT-32, D-161: every service log of this person's visits. */
export default async function StaffLogsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Asked> }) {
  const [{ id }, asked] = await Promise.all([params, searchParams]);
  if (!(await staffFrame(id)).logs) notFound();
  return <RecordLogs scope={{ of: "staff", id }} base={staffTab(id, "service-logs")} asked={asked} />;
}
