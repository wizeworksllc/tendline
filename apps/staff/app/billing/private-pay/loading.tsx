import { Skeleton } from "@wizeworks/silicaui-react";
import { getWords } from "@/lib/lang";

/** Shaped like the Private pay home (D-132): breadcrumb, header, To do, the numbers, tabs, then the invoices. */
export default async function Loading() {
  const { t } = await getWords();
  return (
    <div role="status" aria-busy="true" aria-label={t.office.privatePay.loading} className="flex flex-col gap-page">
      <Skeleton className="h-4 w-40" />
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-4 w-full max-w-lg" />
      </div>
      <Skeleton className="h-32 w-full rounded-box" />
      <Skeleton className="h-28 w-full rounded-box" />
      <Skeleton className="h-10 w-full max-w-xs rounded-field" />
      <Skeleton className="h-64 w-full rounded-box" />
    </div>
  );
}
