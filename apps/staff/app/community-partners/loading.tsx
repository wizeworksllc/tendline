import { Skeleton } from "@wizeworks/silicaui-react";
import { getWords } from "@/lib/lang";

/** Shaped like the list: header, filter, then the table. */
export default async function Loading() {
  const { t } = await getWords();
  return (
    <div role="status" aria-busy="true" aria-label={t.settings.facilities.loading} className="flex flex-col gap-page">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-60" />
        <Skeleton className="h-4 w-full max-w-lg" />
      </div>
      <Skeleton className="h-8 w-full max-w-xl" />
      <Skeleton className="h-64 w-full rounded-box" />
    </div>
  );
}
