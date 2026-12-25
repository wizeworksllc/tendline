"use client";

import { useRouter } from "next/navigation";
import { usePageAddress } from "@/components/page-behind";
import { Pagination } from "@wizeworks/silicaui-react";
import { useWords } from "./lang";

/** "Showing 51–64 of 64" with page controls. The page lives in the URL. Hidden when everything fits on one page, or only the count when `always`. drops: what a new page leaves behind (a row chosen on the old one). */
export function Pager({ page, pageSize, total, drops = [], always = false }: { page: number; pageSize: number; total: number; drops?: string[]; always?: boolean }) {
  const { t } = useWords();
  const router = useRouter();
  const { path: pathname, params } = usePageAddress();
  if (total <= pageSize && !(always && total > 0)) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  const go = (next: number) => {
    const q = new URLSearchParams(params);
    for (const key of drops) q.delete(key);
    if (next > 1) q.set("page", String(next));
    else q.delete("page");
    const s = q.toString();
    router.push(s ? `${pathname}?${s}` : pathname);
  };
  return (
    <div data-pager className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-secondary tabular-nums" aria-live="polite">
        {t.shared.pager.showing(`${from}–${to}`, total)}
      </p>
      {total > pageSize && <Pagination page={page} count={Math.ceil(total / pageSize)} onValueChange={go} color="primary" aria-label={t.shared.pager.pages} />}
    </div>
  );
}
