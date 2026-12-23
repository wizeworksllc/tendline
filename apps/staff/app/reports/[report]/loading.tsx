import { Skeleton } from "@wizeworks/silicaui-react";
import { getWords } from "@/lib/lang";

/** Shaped like a report: its title and controls, a chart card, then a table. The menu stays in place. */
export default async function Loading() {
  const { t } = await getWords();
  return (
    <div role="status" aria-busy="true" aria-label={t.office.reports.loading} className="flex flex-col gap-page">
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
