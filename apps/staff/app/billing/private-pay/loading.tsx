import { Skeleton } from "@wizeworks/silicaui-react";

/** Shaped like the private-pay page: breadcrumb, header, the three totals, tabs, then the invoices. */
export default function Loading() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading private pay" className="flex flex-col gap-5">
      <Skeleton className="h-4 w-40" />
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-4 w-full max-w-lg" />
      </div>
      <Skeleton className="h-28 w-full rounded-box" />
      <Skeleton className="h-10 w-full max-w-xs rounded-field" />
      <Skeleton className="h-64 w-full rounded-box" />
    </div>
  );
}
