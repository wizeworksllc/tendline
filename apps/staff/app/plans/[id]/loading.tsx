import { Skeleton } from "@wizeworks/silicaui-react";
import { getWords } from "@/lib/lang";

/** Shaped like one plan version. */
export default async function Loading() {
  const { t } = await getWords();
  return (
    <div role="status" aria-busy="true" aria-label={t.clients.plans.loadingPlan} className="flex flex-col gap-page">
      <Skeleton className="h-4 w-56" />
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-96 max-w-full" />
        <Skeleton className="h-4 w-full max-w-lg" />
      </div>
      <Skeleton className="h-12 w-full" />
      <div className="grid grid-cols-1 gap-page lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="flex flex-col gap-4">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-40 rounded-box" />)}
        </div>
        <div className="flex flex-col gap-4">
          <Skeleton className="h-48 rounded-box" />
          <Skeleton className="h-40 rounded-box" />
        </div>
      </div>
    </div>
  );
}
