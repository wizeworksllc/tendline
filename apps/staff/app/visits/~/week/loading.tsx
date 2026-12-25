import { Skeleton } from "@wizeworks/silicaui-react";
import { getWords } from "@/lib/lang";

/** Shaped like the week board: the title, the week controls, then the board. */
export default async function Loading() {
  const { t } = await getWords();
  return (
    <div role="status" aria-busy="true" aria-label={t.visits.week.loading} className="flex flex-col gap-page">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-4 w-full max-w-md" />
      </div>
      <Skeleton className="h-10 w-72" />
      <Skeleton className="h-[28rem] w-full rounded-box" />
    </div>
  );
}
