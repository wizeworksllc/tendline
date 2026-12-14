import type { ReactNode, Ref } from "react";

/**
 * PLAT-08 (D-65, "Search on list pages" in docs/07-standards/layout.md): the row above a list
 * card, in every app. Tabs or a heading sit at the start; the search box, and any filters
 * beside it, sit at the end, on the right. The search is never inside the list's card.
 * On a phone the end part takes the full width on its own line under the start part.
 *
 * start: tabs, a heading, or nothing. children: the search box (sm:w-72) and any filters beside it.
 */
export function ListToolbar({ start, children, ref, className = "" }: { start?: ReactNode; children?: ReactNode; ref?: Ref<HTMLDivElement>; className?: string }) {
  return (
    <div ref={ref} className={`flex min-w-0 max-w-full flex-wrap items-end justify-between gap-x-4 gap-y-2 ${className}`}>
      {start}
      {children && <div className="flex w-full flex-wrap gap-2.5 sm:ms-auto sm:w-auto">{children}</div>}
    </div>
  );
}
