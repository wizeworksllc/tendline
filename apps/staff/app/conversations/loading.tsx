import { Card, Skeleton } from "@wizeworks/silicaui-react";
import { getWords } from "@/lib/lang";

/** Shaped like Team messages: header, then the list beside the open conversation. */
export default async function Loading() {
  const { t } = await getWords();
  return (
    <div role="status" aria-busy="true" aria-label={t.chat.loading} data-fill-screen="" className="flex flex-col gap-page lg:h-full">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-full max-w-md" />
      </div>
      <Card className="min-h-72 flex-1 flex-row gap-px overflow-clip">
        <div className="flex w-full flex-col gap-3 p-4 lg:w-[21rem]">
          <Skeleton className="h-10 w-full" />
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
        <Skeleton className="flex-1 rounded-none max-lg:hidden" />
      </Card>
    </div>
  );
}
