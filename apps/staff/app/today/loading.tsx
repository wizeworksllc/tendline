import { Skeleton } from "@wizeworks/silicaui-react";
import { getWords } from "@/lib/lang";

/** Shaped like a home (D-132): the header, To do, the day's numbers, then the panels two across from 64rem. */
export default async function Loading() {
  const { t } = await getWords();
  return (
    <div role="status" aria-busy="true" aria-label={t.visits.today.loading} className="flex flex-col gap-page">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-4 w-full max-w-md" />
      </div>
      <Skeleton className="h-56 w-full rounded-box" />
      <Skeleton className="h-24 w-full rounded-box" />
      <div className="@container">
        <div className="grid grid-cols-1 gap-4 @5xl:grid-cols-2 @5xl:gap-page">
          <Skeleton className="h-64 w-full rounded-box" />
          <Skeleton className="h-64 w-full rounded-box" />
        </div>
      </div>
    </div>
  );
}
