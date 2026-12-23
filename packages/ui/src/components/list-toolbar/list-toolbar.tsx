import type { ReactNode, Ref } from "react";

/**
 * PLAT-08 (D-65, "Search on list pages" in docs/07-standards/layout.md): a list's toolbar, in every
 * app. Tabs or a heading sit at the start; the search box, and any filters beside it, sit at the end,
 * on the right. On an index page it sits inside the list's card (`IndexList`, D-143).
 * On a phone the end part takes the full width on its own line under the start part.
 *
 * start: tabs, a heading, or nothing. children: the search box (sm:w-72) and any filters beside it.
 * fill: in a narrow list card beside an open item (Approvals), the search takes the rest of the row instead
 * of a fixed width at the right, and its own full line when under 12rem is left.
 */
export function ListToolbar({ start, children, ref, fill = false, className = "" }: { start?: ReactNode; children?: ReactNode; ref?: Ref<HTMLDivElement>; fill?: boolean | undefined; className?: string }) {
  return (
    <div ref={ref} className={`flex min-w-0 max-w-full flex-wrap items-end justify-between gap-x-4 gap-y-2 ${className}`}>
      {start}
      {children && <div className={`flex flex-wrap gap-2.5 ${fill ? "min-w-[12rem] flex-1 [&>*]:flex-1" : "w-full sm:ms-auto sm:w-auto"}`}>{children}</div>}
    </div>
  );
}
