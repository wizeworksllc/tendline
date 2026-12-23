"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Pagination } from "@wizeworks/silicaui-react";

/** "Showing 26–50 of 64" with page controls. The page lives in the address. Hidden when everything fits on one page. */
export function Pager({ page, pageSize, total }: { page: number; pageSize: number; total: number }) {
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
      <p className="text-secondary" aria-live="polite">
        Showing <span className="tabular-nums">{from}–{to}</span> of <span className="tabular-nums">{total}</span>
      </p>
      <Pagination page={page} count={Math.ceil(total / pageSize)} onValueChange={go} color="primary" aria-label="Pages" />
    </div>
  );
}
