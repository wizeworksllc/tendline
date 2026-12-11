import { Skeleton } from "@wizeworks/silicaui-react";

/** Shaped like Notices: the title, then one list of rows. */
export default function Loading() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading notices" className="flex max-w-4xl flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-4 w-full max-w-md" />
      </div>
      <Skeleton className="h-96 w-full rounded-box" />
    </div>
  );
}
