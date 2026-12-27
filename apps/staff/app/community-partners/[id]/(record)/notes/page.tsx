import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RecordNotes, type Asked } from "@/components/record-lists/record-lists";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { getPartner } from "../../../data";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.records.tab.notes };
}

/** VISIT-20 (D-128, D-161): every submitted note about the people who belong at this place now. Read only; nobody reviews notes. */
export default async function PartnerNotesPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Asked> }) {
  const [{ id }, asked, can] = await Promise.all([params, searchParams, rights()]);
  if (!can.see.notes || !(await getPartner(id))) notFound();
  return <RecordNotes scope={{ of: "facility", id }} asked={asked} />;
}
