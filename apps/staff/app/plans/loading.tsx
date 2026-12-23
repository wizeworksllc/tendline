import { Skeleton } from "@wizeworks/silicaui-react";
import { getWords } from "@/lib/lang";

/** Shaped like the plans list. */
export default async function Loading() {
  const { t } = await getWords();
  return (
    <div role="status" aria-busy="true" aria-label={t.clients.plans.loading} className="flex flex-col gap-page">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-4 w-full max-w-md" />
      </div>
      <Skeleton className="h-10 w-full max-w-xl" />
      <div className="grid grid-cols-1 gap-page lg:grid-cols-[minmax(0,1fr)_15rem]">
        <Skeleton className="h-96 w-full rounded-box" />
        <Skeleton className="h-64 w-full rounded-box" />
      </div>
    </div>
  );
}
