import { Skeleton } from "@wizeworks/silicaui-react";

/** Shaped like an invoice: breadcrumb, header, then the lines beside the details. */
export default function Loading() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading invoice" className="flex flex-col gap-5">
      <Skeleton className="h-4 w-56" />
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-80" />
        <Skeleton className="h-4 w-40" />
      </div>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Skeleton className="h-72 w-full rounded-box" />
        <Skeleton className="h-72 w-full rounded-box" />
      </div>
    </div>
  );
}
