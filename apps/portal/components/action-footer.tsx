/**
 * A task screen's one main action. Under 1024 px it is fixed just above the dock,
 * which stays (page review P07, as in the consultant app), with the button at its natural width on the right
 * from 768 px. From 1024 px it is the page panel's bottom strip beside the
 * sidebar (navigation.md §5); `inline` puts it at the end of the form instead, where the form
 * places it, at the start of the row. `tablet` hides
 * it from 1024 px, where the page shows the action beside the content.
 */
export function ActionFooter({ children, inline = false, tablet = false }: { children: React.ReactNode; inline?: boolean; tablet?: boolean }) {
  const wide = inline
    ? "md:static md:z-auto md:flex-row md:justify-start md:border-0 md:bg-transparent md:p-0 md:pt-2"
    : "md:flex-row md:items-center md:justify-end md:px-8 lg:sticky lg:inset-x-auto lg:mt-auto lg:h-(--action-footer-h) lg:shrink-0 lg:rounded-b-box lg:px-10 lg:py-0";
  return (
    <footer
      data-action-footer={inline ? undefined : tablet ? "tablet" : "all"}
      className={`fixed inset-x-0 bottom-(--dock-h) z-20 flex flex-col gap-2 border-t border-base-300 bg-base-100 px-4 py-3 lg:bottom-0 ${wide} ${tablet ? "lg:hidden" : ""}`}
    >
      {children}
    </footer>
  );
}
