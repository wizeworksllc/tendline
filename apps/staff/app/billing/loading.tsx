import { Skeleton } from "@wizeworks/silicaui-react";
import { getWords } from "@/lib/lang";

/** Shaped like the Billing home (D-132): header, To do, the money numbers, two panels, then the months grid. */
export default async function Loading() {
  const { t } = await getWords();
  return (
    <div role="status" aria-busy="true" aria-label={t.office.billing.loading} className="flex flex-col gap-page">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-4 w-full max-w-lg" />
      </div>
      <Skeleton className="h-40 w-full rounded-box" />
      <Skeleton className="h-24 w-full rounded-box" />
      <div className="@container">
        <div className="grid grid-cols-1 gap-4 @5xl:grid-cols-2 @5xl:gap-page">
          <Skeleton className="h-56 w-full rounded-box" />
          <Skeleton className="h-56 w-full rounded-box" />
        </div>
      </div>
      <Skeleton className="h-64 w-full rounded-box" />
    </div>
  );
}
