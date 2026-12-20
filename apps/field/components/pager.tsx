"use client";

import { usePathname, useRouter } from "next/navigation";
import { Pagination } from "@wizeworks/silicaui-react";
import { useWords } from "./lang";

/** "Showing 26–50 of 64" with page controls, as on the staff lists. The page lives in the address. Hidden when one page holds everything. */
export function Pager({ page, pageSize, total }: { page: number; pageSize: number; total: number }) {
  const { t } = useWords();
  const router = useRouter();
  const path = usePathname();
  if (total <= pageSize) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-secondary tabular-nums" aria-live="polite">
        {t.teamNotes.showing(`${(page - 1) * pageSize + 1}–${Math.min(total, page * pageSize)}`, total)}
      </p>
      <Pagination page={page} count={Math.ceil(total / pageSize)} onValueChange={(next: number) => router.push(next > 1 ? `${path}?page=${next}` : path)} color="primary" aria-label={t.teamNotes.pages} />
    </div>
  );
}
