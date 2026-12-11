/**
 * The footer of a task screen, where the dock would be: the screen's one main
 * action. Under 1024 px it is fixed to the bottom of the screen; on a phone
 * the button is full width, and from 768 px it sits at its natural width on
 * the right with any note or error on the left. From 1024 px it is the page
 * panel's bottom strip beside the sidebar (navigation.md §5): it sticks to the
 * panel's foot while the page scrolls above it.
 */
export function ActionFooter({ children }: { children: React.ReactNode }) {
  return (
    <footer
      data-action-footer="all"
      className="fixed inset-x-0 bottom-0 z-20 flex flex-col gap-2 border-t border-base-300 bg-base-100 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:flex-row md:items-center md:justify-end md:gap-6 md:px-8 md:[&>p]:mr-auto md:[&>[role=alert]]:mr-auto lg:sticky lg:inset-x-auto lg:mt-auto lg:h-(--action-footer-h) lg:shrink-0 lg:rounded-b-box lg:px-10 lg:py-0"
    >
      {children}
    </footer>
  );
}
