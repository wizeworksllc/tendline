import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RecordNotes, type Asked } from "@/components/record-lists/record-lists";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { getCenterPage } from "../../../data";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.records.tab.notes };
}

/** VISIT-20, D-161: every submitted note about this center's individuals. Read only. */
export default async function CenterNotesPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Asked> }) {
  const [{ id }, asked, can] = await Promise.all([params, searchParams, rights()]);
  if (!can.see.notes || !(await getCenterPage(id))) notFound();
  return <RecordNotes scope={{ of: "center", id }} asked={asked} />;
}
