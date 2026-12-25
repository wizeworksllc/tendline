import { notFound } from "next/navigation";
import { PageModal } from "@/components/page-modal";
import { TimeForm } from "@/components/time/time-form";
import { getWords } from "@/lib/lang";
import { timeHref } from "@/lib/time";
import { myEntry } from "../../entry";

export async function generateMetadata() {
  return { title: (await getWords()).t.travel.changeTitle };
}

/** TIME-01, TIME-03, D-152: change an entry not yet approved, or fix one sent back, in a modal. */
export default async function ChangeTimePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ week?: string }> }) {
  const [{ id }, q] = await Promise.all([params, searchParams]);
  const [{ mine, week, entry }, { t }] = await Promise.all([myEntry(id, q.week), getWords()]);
  if (!entry || entry.status === "approved" || entry.paid) notFound();
  const who = mine.supervisor?.name ?? null;
  return (
    <PageModal back={timeHref(week)} title={entry.status === "sent_back" ? t.travel.fixTitle : t.travel.changeTitle} sub={t.travel.approves(who)}>
      <TimeForm kinds={mine.kinds} clients={mine.clients} today={mine.today} thisWeek={mine.week.current} entry={entry} supervisor={who} />
    </PageModal>
  );
}
