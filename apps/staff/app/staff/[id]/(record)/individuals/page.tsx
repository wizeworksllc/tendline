import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { Asked } from "@/components/record-lists/record-lists";
import { RecordPeople } from "@/components/record-people/record-people";
import { getWords } from "@/lib/lang";
import { staffFrame } from "../../frame";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.records.tab.individuals };
}

/** STAFF-01, D-161: everyone this person works with, as their BCBA or on their team. */
export default async function StaffPeoplePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Asked> }) {
  const [{ id }, asked] = await Promise.all([params, searchParams]);
  if (!(await staffFrame(id)).people) notFound();
  return <RecordPeople scope={{ of: "staff", id }} asked={asked} />;
}
