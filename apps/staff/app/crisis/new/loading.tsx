import { Skeleton } from "@wizeworks/silicaui-react";

/** Shaped like the call screen: the form and the plan side by side. */
export default function Loading() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading call screen" className="flex flex-col gap-5">
      <Skeleton className="h-4 w-48" />
      <Skeleton className="h-8 w-80 max-w-full" />
      <div className="grid gap-6 xl:grid-cols-2">
        <Skeleton className="h-[32rem] w-full rounded-box" />
        <Skeleton className="h-[32rem] w-full rounded-box" />
      </div>
    </div>
  );
}
