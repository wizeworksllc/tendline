import { Skeleton } from "@wizeworks/silicaui-react";
import { getWords } from "@/lib/lang";

/** Shaped like the Reports home: the range row, then cards two by two. The menu stays in place. */
export default async function Loading() {
  const { t } = await getWords();
  return (
    <div role="status" aria-busy="true" aria-label={t.office.reports.loading} className="flex flex-col gap-page">
      <Skeleton className="h-11 w-80 rounded-field" />
      <Skeleton className="h-80 w-full rounded-box" />
      <div className="grid gap-5 md:grid-cols-2">
        <Skeleton className="h-72 rounded-box" />
        <Skeleton className="h-72 rounded-box" />
      </div>
    </div>
  );
}
