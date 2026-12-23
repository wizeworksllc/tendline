import { Skeleton } from "@wizeworks/silicaui-react";
import { getWords } from "@/lib/lang";

/** Shaped like the Payroll home (D-132): breadcrumb, header, To do, the period's numbers, then the exported periods. */
export default async function Loading() {
  const { t } = await getWords();
  return (
    <div role="status" aria-busy="true" aria-label={t.office.payroll.loading} className="flex flex-col gap-page">
      <Skeleton className="h-4 w-40" />
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-4 w-full max-w-lg" />
      </div>
      <Skeleton className="h-32 w-full rounded-box" />
      <Skeleton className="h-24 w-full rounded-box" />
      <Skeleton className="h-72 w-full rounded-box" />
    </div>
  );
}
