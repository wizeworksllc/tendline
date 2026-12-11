import { Skeleton } from "@wizeworks/silicaui-react";

/** Shaped like the crisis line page. */
export default function Loading() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading crisis line" className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-full max-w-md" />
      </div>
      <Skeleton className="h-36 w-full rounded-box" />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <Skeleton className="h-80 w-full rounded-box" />
        <Skeleton className="h-56 w-full rounded-box" />
      </div>
    </div>
  );
}
