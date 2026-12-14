import { Skeleton } from "@wizeworks/silicaui-react";
import { getWords } from "@/lib/lang";

/** Shaped like Today, layout A (D-63): the day strip, the work list beside the day's visits, then a row of panels. */
export default async function Loading() {
  const { t } = await getWords();
  return (
    <div role="status" aria-busy="true" aria-label={t.visits.today.loading} className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-full max-w-md" />
      </div>
      <div className="@container flex flex-col gap-6">
        <Skeleton className="h-40 w-full rounded-box @lg:h-24" />
        <div className="grid grid-cols-1 gap-6 @[56rem]:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <Skeleton className="h-96 w-full rounded-box" />
          <Skeleton className="h-64 w-full rounded-box @[56rem]:h-96" />
        </div>
        <div className="hidden gap-6 @lg:grid @lg:grid-cols-2 @[64rem]:grid-cols-4">
          <Skeleton className="h-72 w-full rounded-box" />
          <Skeleton className="h-72 w-full rounded-box" />
          <Skeleton className="h-72 w-full rounded-box" />
          <Skeleton className="h-72 w-full rounded-box" />
        </div>
        <Skeleton className="h-48 w-full rounded-box @lg:hidden" />
      </div>
    </div>
  );
}
