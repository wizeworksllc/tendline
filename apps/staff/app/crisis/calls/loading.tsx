import { Skeleton } from "@wizeworks/silicaui-react";

/** Shaped like the calls list. */
export default function Loading() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading calls" className="flex flex-col gap-5">
      <Skeleton className="h-4 w-40" />
      <Skeleton className="h-8 w-56" />
      <Skeleton className="h-10 w-full max-w-xl" />
      <Skeleton className="h-96 w-full rounded-box" />
    </div>
  );
}
