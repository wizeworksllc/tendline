import { Skeleton } from "@wizeworks/silicaui-react";

/** Shaped like the open center below the table, which is what loads when a row is chosen. */
export default function Loading() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading Regional Center" className="flex flex-col gap-6 pt-1">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-7 w-80" />
        <Skeleton className="h-4 w-full max-w-lg" />
      </div>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[92px] rounded-box" />)}
      </div>
      <Skeleton className="h-48 w-full rounded-box" />
    </div>
  );
}
