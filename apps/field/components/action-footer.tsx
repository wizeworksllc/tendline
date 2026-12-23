/** On a phone the button is full width; from 768 px it sits at its natural width on the right with any note or error on the left. */
const ROW = "flex flex-col gap-2 md:flex-row md:items-center md:justify-end md:gap-page md:[&>p]:mr-auto md:[&>[role=alert]]:mr-auto";

/**
 * The footer of a screen with one main action. From 1024 px it is the page
 * panel's bottom strip beside the sidebar (navigation.md §5): it sticks to the
 * panel's foot while the page scrolls above it.
 *
 * Under 1024 px a task screen's footer is fixed to the bottom of the screen,
 * where the dock would be, and the screen leaves room for it. A screen that
 * keeps the dock (`dock`, a News and library article) has its footer in the
 * page's flow, stuck just above the dock (`--dock-h`), so it covers neither
 * the dock nor the page's last lines. `prose` lines the footer up with a
 * reading column (`max-w-prose`) instead of the full width.
 */
export function ActionFooter({ children, dock = false, prose = false }: { children: React.ReactNode; dock?: boolean; prose?: boolean }) {
  const place = dock
    ? "sticky bottom-(--dock-h) mt-auto mb-(--dock-h) py-3 lg:bottom-0 lg:mb-0"
    : "fixed inset-x-0 bottom-0 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] lg:sticky lg:inset-x-auto lg:mt-auto";
  return (
    <footer
      data-action-footer="all"
      className={`${place} ${ROW} z-20 border-t border-base-300 bg-base-100 px-4 md:px-8 lg:h-(--action-footer-h) lg:shrink-0 lg:rounded-b-box lg:px-10 lg:py-0`}
    >
      {prose ? <div className={`${ROW} w-full max-w-prose md:mr-auto`}>{children}</div> : children}
    </footer>
  );
}
