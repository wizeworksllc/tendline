import { notFound } from "next/navigation";
import { hasLists, PlacePeopleTab } from "@/components/place-record";
import type { Asked } from "@/components/record-lists/record-lists";
import { getWords } from "@/lib/lang";
import { myPartner } from "@/lib/my-places";

/** VISIT-18, D-161: who is at one community partner: the reader's own individuals, then everyone else by initials. */
export default async function IndividualsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Asked> }) {
  const [{ id }, asked, words] = await Promise.all([params, searchParams, getWords()]);
  const place = await myPartner(id);
  if (!hasLists(place)) notFound();
  return <PlacePeopleTab people={place.clients} asked={asked} words={words} />;
}
