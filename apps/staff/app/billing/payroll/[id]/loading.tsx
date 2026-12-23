import { Skeleton } from "@wizeworks/silicaui-react";
import { getWords } from "@/lib/lang";

/** Shaped like a pay period: breadcrumb, header, the status box, then totals by person and the lines. */
export default async function Loading() {
  const { t } = await getWords();
  return (
    <div role="status" aria-busy="true" aria-label={t.office.period.loading} className="flex flex-col gap-page">
      <Skeleton className="h-4 w-56" />
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-72" />
        <Skeleton className="h-4 w-full max-w-md" />
      </div>
      <Skeleton className="h-16 w-full rounded-box" />
      <Skeleton className="h-56 w-full rounded-box" />
      <Skeleton className="h-72 w-full rounded-box" />
    </div>
  );
}
