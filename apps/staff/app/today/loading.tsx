import { Skeleton } from "@wizeworks/silicaui-react";
import { getWords } from "@/lib/lang";

/** Shaped like Today: the work list and the day's visits, with who is on call and two short lists beside them. */
export default async function Loading() {
  const { t } = await getWords();
  return (
    <div role="status" aria-busy="true" aria-label={t.visits.today.loading} className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-full max-w-md" />
      </div>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="flex flex-col gap-6">
          <Skeleton className="h-56 w-full rounded-box" />
          <Skeleton className="h-96 w-full rounded-box" />
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 xl:grid-cols-1">
          <Skeleton className="h-36 w-full rounded-box" />
          <Skeleton className="h-72 w-full rounded-box" />
          <Skeleton className="h-72 w-full rounded-box" />
        </div>
      </div>
    </div>
  );
}
