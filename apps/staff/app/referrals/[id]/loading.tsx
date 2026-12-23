import { Skeleton } from "@wizeworks/silicaui-react";
import { getWords } from "@/lib/lang";

/** Shaped like one referral: name, box, then the two columns. */
export default async function Loading() {
  const { t } = await getWords();
  return (
    <div role="status" aria-busy="true" aria-label={t.clients.referrals.loading} className="flex flex-col gap-page">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-full max-w-md" />
      </div>
      <Skeleton className="h-24 w-full rounded-box" />
      <div className="grid grid-cols-1 gap-page xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Skeleton className="h-96 w-full rounded-box" />
        <Skeleton className="h-96 w-full rounded-box max-xl:hidden" />
      </div>
    </div>
  );
}
