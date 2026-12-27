import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RecordPeople } from "@/components/record-people/record-people";
import type { Asked } from "@/components/record-lists/record-lists";
import { getWords } from "@/lib/lang";
import { getCenterPage } from "../../../data";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.records.tab.individuals };
}

/** CLIENT-01, D-161: every individual of this center, the active ones to start with. */
export default async function CenterPeoplePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Asked> }) {
  const [{ id }, asked] = await Promise.all([params, searchParams]);
  if (!(await getCenterPage(id))) notFound();
  return <RecordPeople scope={{ of: "center", id }} asked={asked} />;
}
