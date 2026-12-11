import { Skeleton } from "@wizeworks/silicaui-react";

/** Shaped like a course: the lesson on the left, the list of lessons beside it. */
export default function Loading() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading your training" className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-8 w-64" />
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <Skeleton className="aspect-video w-full rounded-box" />
        <Skeleton className="h-72 w-full rounded-box" />
      </div>
    </div>
  );
}
