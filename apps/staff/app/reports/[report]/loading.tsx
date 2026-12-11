import { Skeleton } from "@wizeworks/silicaui-react";

/** Shaped like a report: its title and controls, a chart card, then a table. The menu stays in place. */
export default function Loading() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading report" className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-6 w-64" />
          <Skeleton className="h-4 w-full max-w-md" />
        </div>
        <Skeleton className="h-10 w-72 rounded-field" />
      </div>
      <Skeleton className="h-40 w-full rounded-box" />
      <Skeleton className="h-64 w-full rounded-box" />
    </div>
  );
}
