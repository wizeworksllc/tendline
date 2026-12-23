import { Skeleton } from "@wizeworks/silicaui-react";
import { getWords } from "@/lib/lang";

/** Shaped like the tasks page (D-137): header, then one box with the list and the open task. */
export default async function Loading() {
  const { t } = await getWords();
  return (
    <div role="status" aria-busy="true" aria-label={t.work.tasks.loading} className="flex flex-col gap-page lg:h-full">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-4 w-full max-w-sm" />
      </div>
      <div className="flex min-h-80 flex-1 gap-page">
        <Skeleton className="h-full min-h-80 flex-1 rounded-box" />
        <Skeleton className="h-full min-h-80 w-[24rem] rounded-box max-lg:hidden xl:w-[27.5rem]" />
      </div>
    </div>
  );
}
