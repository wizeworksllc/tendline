import { Skeleton } from "@wizeworks/silicaui-react";

/** Shaped like one staff record. */
export default function Loading() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading staff member" className="flex flex-col gap-6">
      <Skeleton className="h-4 w-48" />
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-80" />
        <Skeleton className="h-4 w-full max-w-lg" />
      </div>
      <Skeleton className="h-48 w-full rounded-box" />
      <div className="grid gap-6 xl:grid-cols-3">
        {[0, 1, 2].map((i) => <Skeleton key={i} className="h-40 rounded-box" />)}
      </div>
    </div>
  );
}
