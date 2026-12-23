import { Skeleton } from "@wizeworks/silicaui-react";
import { getWords } from "@/lib/lang";

/** D-131: shaped like a form page: the breadcrumb, the title and its line, then one column of fields. */
export async function FormPageLoading() {
  const { t } = await getWords();
  return (
    <div role="status" aria-busy="true" aria-label={t.shared.form.loading} className="flex flex-col gap-page">
      <Skeleton className="h-4 w-56" />
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-full max-w-lg" />
      </div>
      <Skeleton className="h-96 w-full max-w-[680px] rounded-box" />
    </div>
  );
}
