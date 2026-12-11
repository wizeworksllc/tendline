import { Skeleton } from "@wizeworks/silicaui-react";

/** Shaped like the map and its list. */
export default function Loading() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading the visits map" className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-4 w-full max-w-md" />
      </div>
      <Skeleton className="h-10 w-full max-w-xl" />
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-[420px] w-full rounded-box lg:h-[620px]" />
    </div>
  );
}
