import { Skeleton } from "@wizeworks/silicaui-react";

/** Shaped like the customers page: breadcrumb, header, then the list. */
export default function Loading() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading customers" className="flex flex-col gap-5">
      <Skeleton className="h-4 w-56" />
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-4 w-full max-w-lg" />
      </div>
      <Skeleton className="h-64 w-full rounded-box" />
    </div>
  );
}
