import { Children, type ReactNode } from "react";
import { Stats } from "@wizeworks/silicaui-react";

/** Literal class names, so Tailwind finds them: how many numbers share a row, narrow and wide. */
const COLUMNS: Record<number, string> = {
  1: "grid-cols-1",
  2: "grid-cols-2",
  3: "grid-cols-3",
  4: "grid-cols-2 @3xl:grid-cols-4",
  5: "grid-cols-3 @4xl:grid-cols-5",
  6: "grid-cols-2 @sm:grid-cols-3 @4xl:grid-cols-6",
};

/** Three to a row on a phone leaves about 95 px each: a money amount fits at this size. */
const THREE_ACROSS = "[&>.stat]:@max-md:px-3 [&_.stat-value]:@max-md:text-lg";

/**
 * PLAT-08 (D-65, "Number strips" in docs/07-standards/layout.md): the row of
 * numbers at the top of a page, a record tab or a report. One look in staff
 * and console. On a phone the numbers stay side by side at a smaller size, two
 * or three to a row, never one big box per screen; with room they share one
 * row. The lines between them are the strip's own background showing through
 * a 1 px gap, so a second row has its line too.
 */
export function StatStrip({ children, label }: { children: ReactNode; label?: string }) {
  const count = Children.toArray(children).length;
  return (
    <div className="@container">
      <Stats
        role={label ? "group" : undefined}
        aria-label={label}
        className={`grid w-full gap-px bg-base-200 ${COLUMNS[count] ?? COLUMNS[6]} [&>.stat]:border-0 [&>.stat]:bg-base-100 [&>.stat]:@max-2xl:px-4 [&>.stat]:@max-2xl:py-3 [&_.stat-value]:@max-2xl:text-2xl [&_.stat-value]:@max-xs:text-lg [&_.stat-title]:@max-2xl:text-sm [&_.stat-desc]:@max-2xl:text-sm ${count === 3 || count === 5 ? THREE_ACROSS : ""}`}
      >
        {children}
      </Stats>
    </div>
  );
}
