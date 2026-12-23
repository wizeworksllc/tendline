import { Skeleton } from "@wizeworks/silicaui-react";
import { getWords } from "@/lib/lang";

/** Shaped like the list: header, the row of filters, then the table. */
export default async function Loading() {
  const { t } = await getWords();
  return (
    <div role="status" aria-busy="true" aria-label={t.clients.referrals.loading} className="flex flex-col gap-page">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-4 w-full max-w-md" />
        </div>
        <Skeleton className="h-10 w-32 rounded-field" />
      </div>
      <Skeleton className="h-10 w-full max-w-xl rounded-field" />
      <Skeleton className="h-96 w-full rounded-box" />
    </div>
  );
}
