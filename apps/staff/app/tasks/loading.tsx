import { Skeleton } from "@wizeworks/silicaui-react";
import { getWords } from "@/lib/lang";

/** Shaped like the tasks page: header, the row of filters, then the list beside the open task. */
export default async function Loading() {
  const { t } = await getWords();
  return (
    <div role="status" aria-busy="true" aria-label={t.work.tasks.loading} className="flex flex-col gap-page">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-4 w-full max-w-sm" />
      </div>
      <Skeleton className="h-10 w-full max-w-xl" />
      <div className="grid grid-cols-1 gap-page xl:grid-cols-[minmax(0,1fr)_minmax(22rem,26rem)]">
        <Skeleton className="h-80 w-full rounded-box" />
        <Skeleton className="h-64 w-full rounded-box max-xl:hidden" />
      </div>
    </div>
  );
}
