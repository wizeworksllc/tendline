import { Skeleton } from "@wizeworks/silicaui-react";
import { consoleWords } from "@tendline/i18n";

/** Shaped like a course: its name and buttons, a wide card and a narrow one. */
export default function Loading() {
  return (
    <div role="status" aria-busy="true" aria-label={consoleWords.training.loadingCourse} className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-8 w-72 max-w-full" />
        <Skeleton className="h-4 w-full max-w-md" />
      </div>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <Skeleton className="h-80 w-full rounded-box" />
        <Skeleton className="h-64 w-full rounded-box" />
      </div>
    </div>
  );
}
