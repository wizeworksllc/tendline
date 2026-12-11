import { Card, Skeleton } from "@wizeworks/silicaui-react";

/** First load: shaped like the tenant page, a wide column and a side column. */
export default function Loading() {
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6" aria-busy="true">
      <Skeleton className="h-4 w-40" />
      <Skeleton className="h-9 w-64" />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Card className="flex flex-col gap-3 p-6">
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-10" />)}
        </Card>
        <Card className="flex flex-col gap-3 p-6">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-6" />)}
        </Card>
      </div>
    </div>
  );
}
