import { Skeleton } from "@wizeworks/silicaui-react";
import { getWords } from "@/lib/lang";

/** Shaped like one individual's record (D-131): the breadcrumb, the header, the tabs, then the main and side columns. */
export default async function Loading() {
  const { t } = await getWords();
  return (
    <div role="status" aria-busy="true" aria-label={t.clients.record.loading} className="flex flex-col gap-page">
      <Skeleton className="h-4 w-48" />
      <div className="flex items-start gap-3.5">
        <Skeleton className="size-16 shrink-0 rounded-full max-sm:hidden" />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <Skeleton className="h-8 w-72 max-w-full" />
          <Skeleton className="h-4 w-full max-w-lg" />
        </div>
      </div>
      <Skeleton className="h-11 w-full" />
      <div className="@container">
        <div className="grid grid-cols-1 items-start gap-page @5xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <div className="flex flex-col gap-page">
            {[0, 1, 2].map((i) => <Skeleton key={i} className="h-40 rounded-box" />)}
          </div>
          <div className="flex flex-col gap-page">
            {[0, 1, 2].map((i) => <Skeleton key={i} className="h-32 rounded-box" />)}
          </div>
        </div>
      </div>
    </div>
  );
}
