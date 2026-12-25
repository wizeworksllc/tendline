import { notFound } from "next/navigation";
import { EntryPanel } from "@/components/time/entry-panel";
import { getWords } from "@/lib/lang";
import { myEntry } from "../entry";

export async function generateMetadata() {
  return { title: (await getWords()).t.travel.entry };
}

/** TIME-01, D-152: one entry of other work, beside the page it was opened from. */
export default async function TimeEntryPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ week?: string }> }) {
  const [{ id }, q] = await Promise.all([params, searchParams]);
  const [{ mine, week, entry }, words] = await Promise.all([myEntry(id, q.week), getWords()]);
  if (!entry) notFound();
  return <EntryPanel entry={entry} supervisor={mine.supervisor?.name ?? null} week={week} words={words} />;
}
