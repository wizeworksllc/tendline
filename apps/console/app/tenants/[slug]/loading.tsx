import { Card, Skeleton } from "@wizeworks/silicaui-react";

/** First load: shaped like the tenant record, its header, a main column and a side column (D-131). */
export default function Loading() {
  return (
    <div className="flex flex-col gap-page" aria-busy="true">
      <Skeleton className="h-4 w-40" />
      <div className="flex items-start gap-3.5">
        <Skeleton className="size-16 shrink-0 rounded-box max-sm:hidden" />
        <div className="flex flex-col gap-2">
          <Skeleton className="h-8 w-64 max-w-full" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
      </div>
      <div className="@container">
        <div className="grid grid-cols-1 items-start gap-page @5xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <Card className="flex flex-col gap-3 p-6">
            {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-10" />)}
          </Card>
          <Card className="flex flex-col gap-3 p-6">
            {[0, 1, 2].map((i) => <Skeleton key={i} className="h-6" />)}
          </Card>
        </div>
      </div>
    </div>
  );
}
