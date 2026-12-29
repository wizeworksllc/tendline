import { Skeleton } from "@wizeworks/silicaui-react";
import { BoardLoading } from "@tendline/ui/today-board";
import { getWords } from "@/lib/lang";

/** Shaped like Today (D-173): the header, then each card in its place. */
export default async function Loading() {
  const { t } = await getWords();
  return (
    <div aria-busy="true" className="flex flex-col gap-page">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-4 w-full max-w-md" />
      </div>
      <BoardLoading label={t.shared.board.loading} />
    </div>
  );
}
