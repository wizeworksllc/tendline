import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RecordLogs, type Asked } from "@/components/record-lists/record-lists";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { customerTab } from "../../../../customers";
import { getCustomer } from "../../../../data";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.records.tab["service-logs"] };
}

/** VISIT-32, D-161: every service log of the individuals at the places this customer pays for. */
export default async function CustomerLogsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Asked> }) {
  const [{ id }, asked, can] = await Promise.all([params, searchParams, rights()]);
  if (!can.see.visits || !(await getCustomer(id))) notFound();
  return <RecordLogs scope={{ of: "customer", id }} base={customerTab(id, "service-logs")} asked={asked} />;
}
