import { Skeleton } from "@wizeworks/silicaui-react";

/** Shaped like one visit's record. */
export default function Loading() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading visit" className="flex flex-col gap-6">
      <Skeleton className="h-4 w-48" />
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-80" />
        <Skeleton className="h-4 w-full max-w-lg" />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-56 rounded-box" />)}
      </div>
    </div>
  );
}
