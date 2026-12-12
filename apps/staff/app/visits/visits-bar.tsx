/**
 * VISIT-01: the row above every visits view. The view switch stays at the top
 * right on a tablet or wider, so it keeps its place when the view changes.
 * The filters share its row when the bar is wide enough for them (a container
 * query, so the sidebar's width counts) and take the row below when not. On a
 * phone the switch fills the top row beside an Export icon.
 *
 * oneRow: the bar width the filters need to share the row. The Week view's
 * arrows fit soonest; the List view's date range needs the most.
 */
const ONE_ROW = {
  compact: { filters: "@2xl:order-1 @2xl:basis-auto @2xl:flex-1", actions: "@2xl:order-2" },
  narrow: { filters: "@4xl:order-1 @4xl:basis-auto @4xl:flex-1", actions: "@4xl:order-2" },
  wide: { filters: "@6xl:order-1 @6xl:basis-auto @6xl:flex-1", actions: "@6xl:order-2" },
} as const;

export function VisitsBar({
  filters,
  exportLink,
  layout,
  oneRow = "narrow",
}: {
  filters: React.ReactNode;
  exportLink?: React.ReactNode;
  layout: React.ReactNode;
  oneRow?: keyof typeof ONE_ROW;
}) {
  const at = ONE_ROW[oneRow];
  return (
    <div className="@container">
      <div className="flex flex-wrap items-center gap-3">
        <div className={`order-2 flex min-w-0 basis-full flex-wrap items-center gap-2.5 ${at.filters}`}>{filters}</div>
        <div className={`order-1 flex items-center gap-3 max-sm:w-full sm:ms-auto ${at.actions}`}>
          <div className="min-w-0 max-sm:flex-1">{layout}</div>
          {exportLink && <div className="sm:order-first">{exportLink}</div>}
        </div>
      </div>
    </div>
  );
}
