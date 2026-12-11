import { Card, Skeleton } from "@wizeworks/silicaui-react";

/** First load: rows shaped like the real table (components.md: Loading). */
export default function Loading() {
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6" aria-busy="true">
      <Skeleton className="h-9 w-48" />
      <Card className="flex flex-col gap-3 p-4">
        {[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-10" />)}
      </Card>
    </div>
  );
}
