import { Skeleton } from "@wizeworks/silicaui-react";

/** Shaped like a day of visits. */
export default function Loading() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading visits" className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-4 w-full max-w-md" />
      </div>
      <Skeleton className="h-10 w-full max-w-xl" />
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-96 w-full rounded-box" />
    </div>
  );
}
