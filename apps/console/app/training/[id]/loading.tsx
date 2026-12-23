import { Skeleton } from "@wizeworks/silicaui-react";
import { consoleWords } from "@tendline/i18n";

/** Shaped like a course record (D-131): the breadcrumb, its name and buttons, a wide column and a side column. */
export default function Loading() {
  return (
    <div role="status" aria-busy="true" aria-label={consoleWords.training.loadingCourse} className="flex flex-col gap-page">
      <Skeleton className="h-4 w-48" />
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-72 max-w-full" />
        <Skeleton className="h-4 w-full max-w-md" />
      </div>
      <div className="@container">
        <div className="grid grid-cols-1 items-start gap-page @5xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <Skeleton className="h-80 w-full rounded-box" />
          <Skeleton className="h-64 w-full rounded-box" />
        </div>
      </div>
    </div>
  );
}
