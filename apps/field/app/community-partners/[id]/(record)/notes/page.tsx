import { notFound } from "next/navigation";
import { hasLists, partnerAt } from "@/components/place-record";
import { recentNotes } from "@/components/record-lists/data";
import { RecordNotes, type Asked } from "@/components/record-lists/record-lists";
import { myPartner } from "@/lib/my-places";

/** VISIT-20, D-161: the submitted notes about people at one community partner, as far as the reader may read them. */
export default async function NotesPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Asked> }) {
  const [{ id }, asked] = await Promise.all([params, searchParams]);
  const place = await myPartner(id);
  if (!hasLists(place)) notFound();
  const { scope } = partnerAt(place.id);
  if (!(await recentNotes(scope))) notFound();
  return <RecordNotes scope={scope} asked={asked} />;
}
