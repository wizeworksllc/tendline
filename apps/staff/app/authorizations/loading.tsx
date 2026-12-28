import { Skeleton } from "@wizeworks/silicaui-react";
import { getWords } from "@/lib/lang";

/** Shaped like the page: header, search bar, tiles, then the list. */
export default async function Loading() {
  const { t } = await getWords();
  return (
    <div role="status" aria-busy="true" aria-label={t.authorizations.loading} className="flex flex-col gap-page">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-full max-w-md" />
      </div>
      <Skeleton className="h-12 w-full rounded-box" />
      <Skeleton className="h-21 w-full rounded-box" />
      <Skeleton className="h-72 w-full rounded-box" />
    </div>
  );
}
