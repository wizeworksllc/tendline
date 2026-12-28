import { Skeleton } from "@wizeworks/silicaui-react";
import { getWords } from "@/lib/lang";

/** Shaped like the page: header, search bar, then the list. */
export default async function Loading() {
  const { t } = await getWords();
  return (
    <div role="status" aria-busy="true" aria-label={t.clinicalNotes.loading} className="flex flex-col gap-page">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-52" />
        <Skeleton className="h-4 w-full max-w-xs" />
      </div>
      <Skeleton className="h-12 w-full rounded-box" />
      <Skeleton className="h-96 w-full rounded-box" />
    </div>
  );
}
