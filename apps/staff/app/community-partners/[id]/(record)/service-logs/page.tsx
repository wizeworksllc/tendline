import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RecordLogs, type Asked } from "@/components/record-lists/record-lists";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { getPartner } from "../../../data";
import { partnerTab } from "../../../partners";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.records.tab["service-logs"] };
}

/** VISIT-32, D-161: every service log of the individuals who belong here. */
export default async function PartnerLogsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Asked> }) {
  const [{ id }, asked, can] = await Promise.all([params, searchParams, rights()]);
  if (!can.see.visits || !(await getPartner(id))) notFound();
  return <RecordLogs scope={{ of: "facility", id }} base={partnerTab(id, "service-logs")} asked={asked} />;
}
