import { Skeleton } from "@wizeworks/silicaui-react";
import { getWords } from "@/lib/lang";

/** Shaped like the call screen: the form and the plan side by side. */
export default async function Loading() {
  const { t } = await getWords();
  return (
    <div role="status" aria-busy="true" aria-label={t.office.crisis.call.loading} className="flex flex-col gap-page">
      <Skeleton className="h-4 w-48" />
      <Skeleton className="h-8 w-80 max-w-full" />
      <div className="grid grid-cols-1 gap-page xl:grid-cols-2">
        <Skeleton className="h-[32rem] w-full rounded-box" />
        <Skeleton className="h-[32rem] w-full rounded-box" />
      </div>
    </div>
  );
}
