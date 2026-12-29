"use client";

import { Pagination } from "@wizeworks/silicaui-react";

/**
 * The page buttons under a list. A phone has room for the first page, the last one and the one that is open; from
 * 640 px the pages beside it show too. Only one of the two is drawn, so a screen reader hears one.
 */
export function PageButtons({ page, count, label, onTurn, className = "" }: { page: number; count: number; label: string; onTurn: (page: number) => void; className?: string }) {
  const shared = { page, count, onValueChange: onTurn, color: "primary" as const, "aria-label": label };
  return (
    <>
      <Pagination {...shared} siblingCount={0} className={`sm:hidden ${className}`} />
      <Pagination {...shared} className={`max-sm:hidden ${className}`} />
    </>
  );
}
