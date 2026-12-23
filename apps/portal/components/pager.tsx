"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Pagination } from "@wizeworks/silicaui-react";
import { portalWords, type Lang } from "@tendline/i18n";

/** "Showing 26–50 of 64" with page controls, as in the staff app. The page lives in the address. Hidden when everything fits on one page. */
export function Pager({ page, pageSize, total, lang }: { page: number; pageSize: number; total: number; lang: Lang }) {
  const t = portalWords(lang);
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  if (total <= pageSize) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  const go = (next: number) => {
    const q = new URLSearchParams(params);
    if (next > 1) q.set("page", String(next));
    else q.delete("page");
    const s = q.toString();
    router.push(s ? `${pathname}?${s}` : pathname);
  };
  return (
    <div data-pager className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-secondary tabular-nums" aria-live="polite">
        {t.pagerShowing(`${from}–${to}`, total)}
      </p>
      <Pagination page={page} count={Math.ceil(total / pageSize)} onValueChange={go} color="primary" aria-label={t.pagerPages} />
    </div>
  );
}
