import type { MyTime } from "@tendline/contracts";
import { PageModal } from "@/components/page-modal";
import { TimeForm } from "@/components/time/time-form";
import { getWords } from "@/lib/lang";
import { read } from "@/lib/read";
import { timeHref } from "@/lib/time";

export async function generateMetadata() {
  return { title: (await getWords()).t.travel.logTitle };
}

/** TIME-01, D-152: log time outside visits, in a modal. */
export default async function LogTimePage() {
  const [mine, { t }] = await Promise.all([read<MyTime>("/me/time"), getWords()]);
  return (
    <PageModal back={timeHref()} title={t.travel.logTitle} sub={t.travel.approves(mine.supervisor?.name ?? null)}>
      <TimeForm kinds={mine.kinds} clients={mine.clients} today={mine.today} thisWeek={mine.week.current} entry={null} supervisor={mine.supervisor?.name ?? null} />
    </PageModal>
  );
}
