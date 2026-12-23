import { Card, CardBody, Skeleton } from "@wizeworks/silicaui-react";
import { getWords } from "@/lib/lang";

/** Shaped like Notices: the title, a day heading, then rows of an icon, two lines and a time. */
export default async function Loading() {
  const { t } = await getWords();
  return (
    <div role="status" aria-busy="true" aria-label={t.visits.notices.loading} className="flex max-w-4xl flex-col gap-page">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-4 w-full max-w-md" />
      </div>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-5 w-24" />
        <Card>
          <CardBody className="gap-0 py-1">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="flex items-start gap-3 py-3">
                <Skeleton className="size-5 shrink-0 rounded-full" />
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <Skeleton className="h-4 w-full max-w-sm" />
                  <Skeleton className="h-3 w-full max-w-xs" />
                </div>
                <Skeleton className="hidden h-4 w-16 sm:block" />
              </div>
            ))}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
