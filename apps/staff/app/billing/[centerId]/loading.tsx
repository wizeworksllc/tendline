import { Skeleton } from "@wizeworks/silicaui-react";

/** Shaped like a worksheet: breadcrumb, title, status box, then the lines. */
export default function Loading() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading worksheet" className="flex flex-col gap-5">
      <Skeleton className="h-4 w-56" />
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-80 max-w-full" />
        <Skeleton className="h-4 w-full max-w-md" />
      </div>
      <Skeleton className="h-16 w-full rounded-box" />
      <Skeleton className="h-96 w-full rounded-box" />
    </div>
  );
}
