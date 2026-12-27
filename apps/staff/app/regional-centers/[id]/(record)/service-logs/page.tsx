import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RecordLogs, type Asked } from "@/components/record-lists/record-lists";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { centerTab } from "../../../centers";
import { getCenterPage } from "../../../data";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.records.tab["service-logs"] };
}

/** VISIT-32, D-161: every service log on this center's authorizations. */
export default async function CenterLogsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Asked> }) {
  const [{ id }, asked, can] = await Promise.all([params, searchParams, rights()]);
  if (!can.see.visits || !(await getCenterPage(id))) notFound();
  return <RecordLogs scope={{ of: "center", id }} base={centerTab(id, "service-logs")} asked={asked} />;
}
