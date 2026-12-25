"use client";

import { useRouter } from "next/navigation";
import { usePageAddress } from "@/components/page-behind";
import { Pagination } from "@wizeworks/silicaui-react";
import { useWords } from "./lang";

/** "Showing 26–50 of 64" with page controls, as on the staff lists. The page lives in the address, beside what else is there (a filter). Hidden when one page holds everything, or only the count when `always`. drops: what a new page leaves behind (a row opened on the old one). */
export function Pager({ page, pageSize, total, drops = [], always = false }: { page: number; pageSize: number; total: number; drops?: string[]; always?: boolean }) {
  const { t } = useWords();
  const router = useRouter();
  const { path, params: asked } = usePageAddress();
  if (total <= pageSize && !(always && total > 0)) return null;
  const hrefOf = (next: number) => {
    const query = new URLSearchParams(asked);
    for (const key of drops) query.delete(key);
    if (next > 1) query.set("page", String(next));
    else query.delete("page");
    return query.size ? `${path}?${query}` : path;
  };
  return (
    <div data-pager className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-secondary tabular-nums" aria-live="polite">
        {t.teamNotes.showing(`${(page - 1) * pageSize + 1}–${Math.min(total, page * pageSize)}`, total)}
      </p>
      {total > pageSize && <Pagination page={page} count={Math.ceil(total / pageSize)} onValueChange={(next: number) => router.push(hrefOf(next))} color="primary" aria-label={t.teamNotes.pages} />}
    </div>
  );
}
