import { Skeleton } from "@wizeworks/silicaui-react";

/** Shaped like the billing page: header, month tabs, the centers table, then held visits beside last month. */
export default function Loading() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading billing" className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-4 w-full max-w-lg" />
      </div>
      <Skeleton className="h-10 w-full max-w-md rounded-field" />
      <Skeleton className="h-64 w-full rounded-box" />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Skeleton className="h-72 w-full rounded-box" />
        <Skeleton className="h-48 w-full rounded-box" />
      </div>
    </div>
  );
}
