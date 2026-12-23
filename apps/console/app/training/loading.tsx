import { Skeleton } from "@wizeworks/silicaui-react";
import { consoleWords } from "@tendline/i18n";

/** Shaped like the course list. */
export default function Loading() {
  return (
    <div role="status" aria-busy="true" aria-label={consoleWords.training.loading} className="flex flex-col gap-page">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-4 w-full max-w-md" />
      </div>
      <Skeleton className="h-10 w-72 max-w-full" />
      <Skeleton className="h-64 w-full rounded-box" />
    </div>
  );
}
