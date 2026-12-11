import { Skeleton } from "@wizeworks/silicaui-react";

/** Shaped like the payroll page: breadcrumb, header, then the periods table. */
export default function Loading() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading payroll" className="flex flex-col gap-5">
      <Skeleton className="h-4 w-40" />
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-4 w-full max-w-lg" />
      </div>
      <Skeleton className="h-72 w-full rounded-box" />
    </div>
  );
}
